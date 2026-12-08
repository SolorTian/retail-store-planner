"""Authenticated local queue consumer. Tokens stay protected on this Windows account."""
import base64
import ctypes
import json
import os
import threading
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PRIVATE = ROOT / 'private'
URL = 'https://kzzyeoehfbvslxfcyayi.supabase.co'

def protect(data, decrypt=False):
    if os.name != 'nt':
        raise RuntimeError('Windows credential protection required')
    from ctypes import wintypes
    class Blob(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('data', ctypes.POINTER(ctypes.c_ubyte))]
    buffer = ctypes.create_string_buffer(data)
    source = Blob(len(data), ctypes.cast(buffer, ctypes.POINTER(ctypes.c_ubyte)))
    result = Blob()
    operation = ctypes.windll.crypt32.CryptUnprotectData if decrypt else ctypes.windll.crypt32.CryptProtectData
    if not operation(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(result)):
        raise RuntimeError('Windows credential protection failed')
    try:
        return ctypes.string_at(result.data, result.size)
    finally:
        ctypes.windll.kernel32.LocalFree(result.data)

class CloudBridge:
    def __init__(self, app):
        self.app = app
        self.lock = threading.RLock()
        self.session = None
        self.status = {'connected': False, 'enabled': False, 'message': '請在巡店地圖連接此電腦'}
        self.config = json.loads((ROOT / 'cloud-public.json').read_text('utf-8'))
        self.file = PRIVATE / 'cloud-session.dpapi'
        device_file = PRIVATE / 'device-id.txt'
        self.device = device_file.read_text().strip() if device_file.exists() else str(uuid.uuid4())
        uuid.UUID(self.device)
        device_file.write_text(self.device)
        if self.file.exists():
            try:
                self.session = json.loads(protect(self.file.read_bytes(), decrypt=True))
            except Exception:
                self.status['message'] = '電腦登入已到期，請重新連接'

    def persist(self):
        temporary = self.file.with_suffix('.tmp')
        temporary.write_bytes(protect(json.dumps(self.session).encode()))
        temporary.replace(self.file)

    def request(self, path, body, token=None):
        headers = {'apikey': self.config['publishableKey'], 'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = 'Bearer ' + token
        request = urllib.request.Request(URL + path, data=json.dumps(body, allow_nan=False).encode(), headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            # No response bodies or tokens enter logs or the local web UI.
            if error.code in (401, 403):
                raise PermissionError('同步電腦授權未完成或已到期') from None
            raise RuntimeError('雲端作業未完成，原資料保留') from None

    def token(self):
        with self.lock:
            if not self.session:
                raise PermissionError('請先連接同步電腦')
            if self.session.get('expires_at', 0) < time.time() + 120:
                refreshed = self.request('/auth/v1/token?grant_type=refresh_token', {'refresh_token': self.session['refresh_token']})
                if not refreshed.get('access_token') or not refreshed.get('refresh_token'):
                    raise PermissionError('請重新連接同步電腦')
                self.session = {key: refreshed[key] for key in ('access_token', 'refresh_token', 'expires_at')}
                self.persist()
            return self.session['access_token']

    def rpc(self, action, **payload):
        return self.request('/rest/v1/rpc/planner_desktop189', {'action': action, 'payload': {'device': self.device, **payload}}, self.token())

    def pair(self, session):
        if not isinstance(session, dict) or any(not isinstance(session.get(k), str) or not 1 <= len(session[k]) < 20000 or any(c in session[k] for c in '\r\n') for k in ('access_token', 'refresh_token')):
            raise ValueError('網站登入資料不完整')
        candidate = {key: session[key] for key in ('access_token', 'refresh_token', 'expires_at')}
        with self.lock:
            old = self.session
            self.session = candidate
            try:
                result = self.rpc('heartbeat')  # SQL verifies the existing administrator identity.
                self.persist()
                self.status.update(connected=True, enabled=result['enabled'], message='此電腦已連接網站，等待更新工作')
            except Exception:
                self.session = old
                raise

    def progress(self, job, message):
        self.rpc('progress', id=job['id'], lease=job['lease'], message=message)
        self.status['message'] = message

    def heartbeat_loop(self):
        while True:
            if self.session:
                try:
                    result = self.rpc('heartbeat')
                    self.status.update(connected=True, enabled=result['enabled'])
                except Exception:
                    self.status.update(connected=False, message='雲端連線未完成；請確認網路或重新連接')
            time.sleep(25)

    def poll_loop(self):
        while True:
            if self.status['connected'] and self.status['enabled']:
                with self.app.LOCK:
                    available = not self.app.STATE['busy'] and self.app.JOBS.empty()
                    if available:
                        self.app.STATE['busy'] = True
                if available:
                    try:
                        result = self.rpc('claim')
                        job = result.get('job')
                        if job:
                            account = job['account']
                            self.app.account_id(account)
                            with self.app.LOCK:
                                if not any(a['account'] == account for a in self.app.STATE['accounts']):
                                    self.app.STATE['accounts'].append({'account': account, 'name': account.split('@')[0], 'enabled': True, 'status': '等待登入', 'detail': '', 'files': [], 'lastSuccess': None, 'step': 0, 'total': 7})
                                    self.app.save()
                            self.app.JOBS.put(('cloud', [account], job['period'], job))
                        else:
                            self.app.STATE['busy'] = False
                    except Exception:
                        self.app.STATE['busy'] = False
                        self.status['message'] = '讀取網站工作未完成，稍後重新連線'
            time.sleep(5)

    def start(self):
        threading.Thread(target=self.heartbeat_loop, daemon=True).start()
        threading.Thread(target=self.poll_loop, daemon=True).start()
