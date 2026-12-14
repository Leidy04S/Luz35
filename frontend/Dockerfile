# Nginx sirve todos los recursos locales y conecta el navegador con la API.
FROM nginx:1.28-alpine
COPY index.html estilo.css app.js camara.png /usr/share/nginx/html/
COPY nginx.conf /etc/nginx/conf.d/default.conf
