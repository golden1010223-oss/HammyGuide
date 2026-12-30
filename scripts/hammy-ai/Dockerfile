FROM node:24-bookworm-slim
WORKDIR /opt/hammy
ENV HAMMY_HOSTED=1 HAMMY_CPU=1 HAMMY_WEIGHTS=/models/Qwen.gguf PORT=3098 NODE_LLAMA_CPP_SKIP_DOWNLOAD=true
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 ca-certificates && mkdir -p /models && chown node:node /models /opt/hammy
USER node
COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --chown=node:node serve.mjs ./
EXPOSE 3098
CMD ["node","serve.mjs"]
