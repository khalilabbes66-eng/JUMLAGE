FROM directus/directus:12.7.0

USER root
COPY infrastructure/directus/patch-s3-endpoint.mjs /tmp/jumlage-patch-s3.mjs
RUN node /tmp/jumlage-patch-s3.mjs && rm /tmp/jumlage-patch-s3.mjs
COPY --chown=node:node infrastructure/directus/extensions/jumlage-delivery /directus/extensions/jumlage-delivery
COPY --chown=node:node infrastructure/directus/extensions/jumlage-editor /directus/extensions/jumlage-editor
USER node
