# Silence S01

Controla tu scooter eléctrico Silence S01 en Gladys Assistant.

## Instalación

En Gladys, abre **Integraciones**, luego la tienda de integraciones externas, busca **Silence S01** y pulsa **Instalar**.

## Configuración

Indica el correo y la contraseña de tu cuenta de la app Silence, y la **clave de API de la app**: la clave Firebase pública incluida en la app Silence, publicada por el proyecto comunitario [homeassistant-silence](https://github.com/lorenzo-deluca/homeassistant-silence). Usa **Probar la conexión** y guarda. La integración es de solo lectura: nunca envía órdenes al scooter y no está afiliada a Silence.

## Dispositivos

Un dispositivo por scooter: nivel de batería, autonomía, temperatura de la batería, cuentakilómetros, velocidad, carga, alarma y estado. Añádelo desde el descubrimiento. La nube se lee cada 5 minutos por defecto (mínimo 1 minuto).

## Escenas y paneles

Disparadores: _Carga iniciada_, _Carga terminada_, _Alarma activada_, _Batería baja_ (umbral en la configuración). Acción: _Actualizar el scooter_, que devuelve nivel de batería, autonomía y carga. Widget: _Estado del scooter_ (batería, autonomía, cuentakilómetros, estado, alarma, última posición, botón de actualizar) para el primer scooter de la cuenta.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-silence-s01/issues).
