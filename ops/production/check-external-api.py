#!/usr/bin/env python3
"""Unauthenticated transport checks using curl's standard TLS validation (no config or insecure flag)."""
import datetime
import json
from pathlib import Path
import socket
import subprocess
import tempfile

IP = '166.0.112.187'
PORTAL_ORIGINS = ('https://nodia-tools.cv', 'https://nodia-1ge.pages.dev')
UNTRUSTED_ORIGIN = 'https://db.nodia-tools.cv'


def request(method, path, headers=None, data=None):
    with tempfile.TemporaryDirectory(prefix='nodia-public-transport-') as directory:
        body = Path(directory) / 'body'
        metadata = Path(directory) / 'headers'
        args = ['curl.exe', '--disable', '--silent', '--show-error', '--noproxy', '*', '--connect-timeout', '5',
                '--max-time', '15', '--max-redirs', '0', '--request', method,
                '--output', str(body), '--dump-header', str(metadata), '--write-out', '%{http_code}|%{ssl_verify_result}']
        for key, value in (headers or {}).items():
            args.extend(['--header', key + ': ' + value])
        if data is not None:
            args.extend(['--data-binary', data])
        args.append('https://' + IP + path)
        result = subprocess.run(args, capture_output=True, text=True, timeout=20)
        if result.returncode:
            raise RuntimeError('Standard curl TLS/request check failed with exit ' + str(result.returncode))
        status, verification = result.stdout.strip().split('|')
        if verification != '0':
            raise RuntimeError('TLS verification was not successful')
        fields = {}
        for line in metadata.read_text(encoding='iso8859-1').splitlines():
            if ':' in line:
                key, value = line.split(':', 1)
                fields[key.lower()] = value.strip()
        return int(status), fields, body.read_bytes()


def require_credentialed_origin(headers, origin, operation):
    if (headers.get('access-control-allow-origin') != origin
            or headers.get('access-control-allow-credentials') != 'true'):
        raise RuntimeError(f'{operation}: missing credentialed CORS for {origin}')


def login_preflight(origin):
    return request('OPTIONS', '/api/v1/auth/login', {
        'Origin': origin, 'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type'})


def anonymous_refresh(origin):
    return request('POST', '/api/v1/auth/refresh', {
        'Origin': origin, 'Content-Type': 'application/json'}, data='{}')


def verify_auth_origins():
    results = {}
    for origin in PORTAL_ORIGINS:
        options, headers, _ = login_preflight(origin)
        require_credentialed_origin(headers, origin, 'Login preflight')
        methods = {value.strip() for value in headers.get('access-control-allow-methods', '').split(',')}
        allowed = {value.strip() for value in headers.get('access-control-allow-headers', '').lower().split(',')}
        if options != 204 or 'POST' not in methods or not {'authorization', 'content-type'} <= allowed:
            raise RuntimeError(f'Login preflight failed for {origin} (HTTP {options})')
        refresh, headers, body = anonymous_refresh(origin)
        require_credentialed_origin(headers, origin, 'Anonymous refresh')
        if refresh != 401 or json.loads(body).get('message') != 'auth:session_expired':
            raise RuntimeError(f'Anonymous refresh failed for {origin} (HTTP {refresh})')
        results[origin] = {'login_preflight_http': options, 'anonymous_refresh_http': refresh}

    _, headers, _ = login_preflight(UNTRUSTED_ORIGIN)
    if 'access-control-allow-origin' in headers:
        raise RuntimeError(f'Unexpected CORS access for {UNTRUSTED_ORIGIN}')
    status, headers, body = anonymous_refresh(UNTRUSTED_ORIGIN)
    if (status != 403 or 'access-control-allow-origin' in headers
            or json.loads(body).get('message') != 'auth:invalid_origin'):
        raise RuntimeError(f'Unexpected auth access for {UNTRUSTED_ORIGIN} (HTTP {status})')
    return results


def main():
    status, _, body = request('GET', '/api/v1')
    assert status == 200 and body == b'Hello World!'
    protected, _, _ = request('GET', '/api/v1/auth/me')
    assert protected == 401
    auth_origins = verify_auth_origins()
    boundary, _, _ = request('GET', '/api/v10')
    assert boundary == 404
    ports = {}
    for port in (443, 3000, 6379):
        try:
            with socket.create_connection((IP, port), timeout=3):
                ports[str(port)] = True
        except OSError:
            ports[str(port)] = False
    assert ports == {'443': True, '3000': False, '6379': False}
    result = {'schema_version': 2, 'status': 'verified_external_https_transport',
              'checked_at_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'api_url': 'https://' + IP + '/api/v1', 'root_http': 200, 'expected_body': True,
              'curl_default_configuration_disabled': True, 'insecure_TLS_flags_used': False,
              'standard_curl_TLS_verification': True, 'frontend_cors_exact': True, 'credentialed_cors': True,
              'auth_origins': auth_origins, 'rejected_origin': UNTRUSTED_ORIGIN,
              'unauthenticated_me_http': 401, 'prefix_boundary_http': 404,
              'ports_reachable_from_pc': ports, 'google_login_performed': False, 'business_mutations_requested': False}
    output = Path('output/production/external-api-latest.json')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(json.dumps(result))


if __name__ == '__main__':
    main()
