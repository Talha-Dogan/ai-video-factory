# Render sandbox for the Animate video engine. Builds LLM-authored scene JS inside an isolated,
# network-disabled container — see lib/production/animate-sandbox.ts for the docker run flags
# (--network none, --read-only, --cpus/--memory/--pids-limit, --cap-drop=ALL, non-root user).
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
# Inner wall-clock backstop, independent of animate-sandbox.ts's own 10-minute timeout: if the host
# process managing this container dies or restarts mid-render, this still kills a hung AI-authored
# scenes.js (e.g. an infinite loop in a per-frame draw callback) instead of it running forever.
# Killing PID 1 tears down the whole container's process tree (Chromium, ffmpeg, everything in it).
ENTRYPOINT ["timeout", "--signal=KILL", "540", "node", "/app/runner/run.mjs"]
CMD ["/work"]
