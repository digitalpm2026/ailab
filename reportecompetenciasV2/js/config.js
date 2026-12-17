/* ===== CONFIGURACIÓN DE LA LANDING =====================================
   Cambia solo lo que está entre comillas. Ver LEEME.txt.            */
window.CONFIG = {
  // Enlace de pago (Stripe Payment Link, PayPal, Payphone, Kushki, etc.).
  // Si lo dejas vacío, el botón "Comprar mi reporte" lleva al formulario
  // de pedido y ustedes cobran después.
  CHECKOUT_URL: "",

  // Dirección que recibe el formulario (por ejemplo, de Formspree:
  // "https://formspree.io/f/xxxxxxx"). Si la dejas vacía, el formulario
  // abre WhatsApp con los datos listos (número en WHATSAPP); si tampoco
  // hay número, abre el correo del cliente dirigido a EMAIL.
  FORM_ENDPOINT: "",

  // Contacto: se muestra en el pie de página y recibe los pedidos.
  EMAIL: "contacto@pra2media.com",            // ej. "ailab@pra2media.com"
  WHATSAPP: "593998813569"          // solo números con código de país, ej. "593999999999"
};
