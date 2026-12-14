# WhatsApp

## Lo que ya funciona (sin servicios externos)
Tras reservar, el cliente ve el botón **Enviar por WhatsApp**, que abre `https://wa.me/<número>` con un mensaje ya escrito con **código, servicio, fecha y hora**. También hay botones de contacto y de consulta de reservación. El envío lo hace la persona desde su WhatsApp: el sistema **no simula** envíos automáticos.

Configura el número en `backend/.env` → `BUSINESS_WHATSAPP` (solo dígitos con código de país, ej. `50255550000`).

## Notificaciones automáticas (NO implementadas)
Enviar mensajes sin intervención humana requiere la **WhatsApp Business Platform (Cloud API de Meta)** o un proveedor como Twilio: cuenta verificada, número dedicado y plantillas aprobadas. Es de pago por conversación y depende de terceros.

Punto de integración sugerido: en `backend/src/services/bookings.js`, justo después del `commit()` de `create()` y de la cancelación en `cancel()`, llamar a un módulo `services/notifier.js` (a crear) que lea de `.env`:

```
WHATSAPP_API_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_TEMPLATE_CONFIRMATION=
```
Guarda siempre el token solo en variables de entorno del servidor, nunca en el frontend.
