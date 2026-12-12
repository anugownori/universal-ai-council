import { getLlama, LlamaChatSession } from "node-llama-cpp";
import http from "node:http";
const llama = await getLlama({ gpu: false });
const models = {};
for (const [id, file] of Object.entries({
  qwen: "qwen.gguf",
  smol: "smol.gguf",
})) {
  const model = await llama.loadModel({
    modelPath: process.cwd() + "/" + file,
  });
  const context = await model.createContext({ contextSize: 3072, threads: 2 });
  models[id] = context.getSequence();
}
let queue = Promise.resolve();
http
  .createServer(async (req, res) => {
    if (req.url === "/v1/models")
      return res.end(
        JSON.stringify({ data: Object.keys(models).map((id) => ({ id })) }),
      );
    let raw = "";
    for await (const chunk of req) raw += chunk;
    queue = queue
      .then(async () => {
        if (res.destroyed) return;
        const { model, messages, max_tokens } = JSON.parse(raw);
        const seq = models[model];
        await seq.clearHistory();
        const session = new LlamaChatSession({
          contextSequence: seq,
          systemPrompt: messages[0].content,
        });
        const stop = new AbortController();
        res.on("close", () => stop.abort());
        const content = await session.prompt(messages[1].content, {
          maxTokens: max_tokens,
          temperature: 0.2,
          signal: stop.signal,
        });
        res.end(
          JSON.stringify({
            choices: [{ message: { content } }],
            usage: { completion_tokens: seq.model.tokenize(content).length },
          }),
        );
        session.dispose();
      })
      .catch(() => {
        res.statusCode = 500;
        res.end();
      });
  })
  .listen(11435, "127.0.0.1", () => console.log("ready"));
