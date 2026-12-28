"""Brevo simulado para probar el panel en GitHub Actions (sin red ni claves reales)."""
import base64, json, sys
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

ahora = datetime.now(timezone.utc)
CONTACTOS = [{
    'email': f'persona{i}@empresa{i % 7}.com', 'id': i,
    'createdAt': (ahora - timedelta(days=i * 1.3)).strftime('%Y-%m-%dT%H:%M:%S.000Z'),
    'emailBlacklisted': i % 11 == 0, 'listIds': [7], 'listUnsubscribed': [7] if i % 13 == 0 else [],
} for i in range(1, 640)]
CAMPANAS = [{
    'id': 3, 'name': 'Edición 01', 'subject': 'AI Lab · Edición n.º 01', 'sentDate': ahora.isoformat(),
    'recipients': {'lists': [7]},
    'statistics': {'globalStats': {'sent': 600, 'delivered': 590, 'uniqueViews': 300, 'uniqueClicks': 61,
                                   'unsubscriptions': 3, 'hardBounces': 4, 'softBounces': 6, 'complaints': 0,
                                   'appleMppOpens': 90, 'viewed': 400, 'clickers': 70, 'trackableViews': 200}},
}, {'id': 2, 'name': 'Otra lista', 'subject': 'Reporte PRA2MEDIA', 'sentDate': ahora.isoformat(),
    'recipients': {'lists': [2]}, 'statistics': {'globalStats': {'sent': 10, 'delivered': 10}}}]


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def responder(self, codigo, datos):
        b = json.dumps(datos).encode()
        self.send_response(codigo)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.headers.get('api-key') != 'clave-de-prueba':
            return self.responder(401, {'code': 'unauthorized', 'message': 'Key not found'})
        u = urlparse(self.path); q = parse_qs(u.query)
        if u.path == '/v3/contacts/lists':
            return self.responder(200, {'count': 2, 'lists': [{'id': 2, 'name': 'Clientes reporte'}, {'id': 7, 'name': 'AI Lab · Suscripción newsletter'}]})
        if u.path == '/v3/contacts/lists/7/contacts':
            off, lim = int(q['offset'][0]), int(q['limit'][0])
            return self.responder(200, {'contacts': CONTACTOS[off:off + lim], 'count': len(CONTACTOS)})
        if u.path == '/v3/emailCampaigns':
            assert q['statistics'] == ['globalStats'] and q['status'] == ['sent']
            return self.responder(200, {'campaigns': CAMPANAS, 'count': 2})
        if u.path == '/v3/emailCampaigns/3':
            assert q['statistics'] == ['linksStats']
            return self.responder(200, {'id': 3, 'statistics': {'linksStats': {
                'https://ailab.pra2media.com/encuesta/?ed=01&r=mucho': {'nbClick': 12},
                'https://ailab.pra2media.com/analisis-x.html': 40}}})
        if u.path == '/v3/senders':
            return self.responder(200, {'senders': [{'id': 1, 'name': 'Otro', 'email': 'otro@pra2media.com', 'active': True},
                                                    {'id': 2, 'name': 'AI Lab', 'email': 'contacto@pra2media.com', 'active': True}]})
        self.responder(404, {'message': 'not found'})

    def do_POST(self):
        if urlparse(self.path).path.startswith('/push/'):
            # Servicio de avisos al teléfono simulado: anota lo que recibe y responde como uno real
            crudo = self.rfile.read(int(self.headers.get('Content-Length') or 0))
            caducado = 'caducado' in self.path
            if len(sys.argv) > 3:
                with open(sys.argv[3], 'a') as f:
                    f.write(json.dumps({'ruta': self.path, 'caducado': caducado, 'cabeceras': {k.lower(): v for k, v in self.headers.items()}, 'cuerpo': base64.b64encode(crudo).decode()}) + '\n')
            self.send_response(410 if caducado else 201)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        if self.headers.get('api-key') != 'clave-de-prueba':
            return self.responder(401, {'code': 'unauthorized', 'message': 'Key not found'})
        cuerpo = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        if urlparse(self.path).path == '/v3/smtp/email' and 'BREVO-CAIDO' in cuerpo.get('subject', ''):
            return self.responder(500, {'message': 'caido'})   # para probar que un fallo de correo no rompe el guardado
        if urlparse(self.path).path == '/v3/smtp/email' and len(sys.argv) > 2:
            # Los correos «enviados» quedan en un archivo para que la prueba lea el código
            with open(sys.argv[2], 'a') as f:
                f.write(json.dumps({'de': cuerpo['sender']['email'], 'para': cuerpo['to'][0]['email'], 'asunto': cuerpo['subject'], 'html': cuerpo.get('htmlContent', ''), 'tags': cuerpo.get('tags', [])}) + '\n')
            return self.responder(201, {'messageId': '<prueba@simulado>'})
        self.responder(404, {'message': 'not found'})


HTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
