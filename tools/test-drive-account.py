"""Actual OAuth/Drive client against local TLS fixtures; never contacts Google."""
import http.server
import json
import pathlib
import ssl
import subprocess
import tempfile
import threading
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAYLOAD = b'\x7fCNT' + bytes(252)


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send(self, status, value, content_type='application/json', **headers):
        body = json.dumps(value).encode() if isinstance(value, dict) else value
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        for key, value in headers.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        assert self.path == '/token'
        form = urllib.parse.parse_qs(self.rfile.read(int(self.headers['Content-Length'])).decode())
        assert form['client_id'] == ['fixture.apps.googleusercontent.com']
        assert form['client_secret'] == ['fixture-secret']
        if form['grant_type'] == ['authorization_code']:
            assert form['code'] == ['fixture-code'] and len(form['code_verifier'][0]) == 64
            assert form['redirect_uri'] == ['http://127.0.0.1:8081/api/drive/auth/callback']
        elif form.get('refresh_token') == ['invalid']:
            return self.send(400, {'error': 'invalid_grant'})
        else:
            assert form['grant_type'] == ['refresh_token'] and form['refresh_token'] == ['fixture-refresh']
        self.send(200, {'access_token': 'fixture-token', 'refresh_token': 'fixture-refresh',
                        'expires_in': 3600, 'scope': 'https://www.googleapis.com/auth/drive.readonly'})

    def do_GET(self):
        if self.path == '/signed-content':
            assert self.headers.get('Authorization') is None
            return self.send(200, PAYLOAD, 'application/octet-stream')
        if self.headers.get('Authorization') != 'Bearer fixture-token':
            return self.send(401, {'error': {'message': 'expired'}})
        parsed = urllib.parse.urlparse(self.path)
        query = urllib.parse.parse_qs(parsed.query)
        if parsed.path == '/drive/v3/files':
            if query.get('pageToken') == ['page2']:
                return self.send(200, {'files': [{'id': 'file', 'name': 'ação.pkg', 'mimeType': 'application/octet-stream'}]})
            return self.send(200, {'nextPageToken': 'page2', 'files': [
                {'id': 'folder', 'name': 'Pasta privada', 'mimeType': 'application/vnd.google-apps.folder'},
                {'id': 'native', 'name': 'Sheet', 'mimeType': 'application/vnd.google-apps.spreadsheet'}]})
        file_id = parsed.path.rsplit('/', 1)[-1]
        if query.get('alt') != ['media']:
            return self.send(200, {'name': 'Pasta privada', 'size': '256', 'capabilities': {'canDownload': True}})
        if file_id == 'html':
            return self.send(200, b'<html>login</html>', 'text/html')
        if file_id == 'short':
            return self.send(200, b'short', 'application/octet-stream')
        if file_id == 'quota':
            return self.send(403, {'error': {'message': 'quota'}})
        if file_id == 'redirect':
            return self.send(302, b'', Location='https://untrusted.invalid/')
        if file_id == 'signed':
            return self.send(302, b'', Location='https://fixture.googleusercontent.com/signed-content')
        self.send(200, PAYLOAD, 'application/octet-stream')


with tempfile.TemporaryDirectory(prefix='hldrive-account-') as temp:
    temp = pathlib.Path(temp)
    cert, key = temp / 'cert.pem', temp / 'key.pem'
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', str(key),
                    '-out', str(cert), '-days', '1', '-subj', '/CN=www.googleapis.com',
                    '-addext', 'subjectAltName=DNS:www.googleapis.com,DNS:oauth2.googleapis.com,DNS:fixture.googleusercontent.com'],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(cert, key)
    server.socket = tls.wrap_socket(server.socket, server_side=True)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        binary = ROOT / 'build/drive_account_test'
        subprocess.run(['g++', '-std=c++20', '-Wall', '-Wextra', '-Wno-missing-field-initializers',
                        '-Isource/backend/include', '-Ibuild/test-include', 'tests/drive_account_test.cpp',
                        'source/backend/src/json_writer.cpp', 'source/backend/src/drive_parser.cpp',
                        '-lcurl', '-lssl', '-lcrypto', '-pthread', '-o', str(binary)], cwd=ROOT, check=True)
        subprocess.run([str(binary), str(server.server_port), str(cert), str(temp)], check=True)
    finally:
        server.shutdown()
        server.server_close()
