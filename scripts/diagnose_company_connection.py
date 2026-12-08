"""One unauthenticated GET of the public login page. No secrets or report access."""
import json, re, urllib.request, urllib.error

url = 'https://ttl.unidyna.com/ubmsys/login'
request = urllib.request.Request(url, headers={'User-Agent':'RetailStorePlannerSync/1.0','Referer':url})
try:
    try:
        response = urllib.request.urlopen(request, timeout=30)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        text = response.read(131072).decode('utf-8','replace')
        headers = response.headers
        title = re.search(r'<title[^>]*>(.*?)</title>',text,re.S|re.I)
        print(json.dumps({
            'requested_url':url, 'status':response.code,
            'server':headers.get('server'), 'content_type':headers.get('content-type'),
            'cf_mitigated':headers.get('cf-mitigated'),
            'proxy_reason':headers.get('x-mitmproxy-blocked-reason'),
            'title':re.sub(r'\s+',' ',title.group(1)).strip()[:100] if title else None,
            'login_fields_present':all(s in text for s in ('user_account','user_pwd')),
            'markers':{s:s.lower() in text.lower() for s in ['cloudflare','Just a moment','Attention Required','challenge-platform','Access denied','ROBOTS_DENIED','Forbidden']},
            'body_bytes_read':len(text.encode()),
        },ensure_ascii=False))
except Exception as error:
    print(json.dumps({'requested_url':url,'exception_type':type(error).__name__}))

