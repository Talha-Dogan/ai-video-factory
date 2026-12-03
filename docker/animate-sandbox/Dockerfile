# Render sandbox for the Animate video engine. Builds LLM-authored scene JS inside an isolated,
# network-disabled container — see lib/video-engine/animate/sandbox.ts for the docker run flags
# (--network none, --read-only, --cpus/--memory/--pids-limit, non-root user).
FROM mcr.microsoft.com/playwright:v1.49.0-noble

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g playwright@1.49.0

WORKDIR /app
COPY vendor/animate /app/animate
COPY vendor/animate-runner /app/runner

RUN useradd -m -u 10001 render \
  && mkdir -p /work \
  && chown -R render:render /app /work /home/render

USER render
ENV HOME=/home/render
ENTRYPOINT ["node", "/app/runner/run.mjs"]
CMD ["/work"]
