require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const { spawn } = require('child_process');
const { randomUUID } = require('crypto');

const app = express();
app.use(express.json({ limit: '8mb' }));

const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
const PORT = process.env.CLAUDE_PROXY_PORT || 8080;
const PROXY_API_KEY = process.env.CLAUDE_PROXY_API_KEY || null;

// Optional: reject requests with wrong key
app.use('/v1', (req, res, next) => {
  if (!PROXY_API_KEY) return next();
  const key = req.headers.authorization?.replace('Bearer ', '');
  if (key !== PROXY_API_KEY) return res.status(401).json({ error: { message: 'Invalid proxy API key' } });
  next();
});

app.get('/health', (req, res) => res.json({ status: 'ok', bin: CLAUDE_BIN }));

// Accepts Anthropic SDK format: POST /v1/messages
app.post('/v1/messages', async (req, res) => {
  const { system, messages, model, max_tokens } = req.body;

  if (!messages || messages.length === 0) {
    return res.status(400).json({ error: { message: 'messages array is required' } });
  }

  const prompt = formatMessages(messages);
  const args = buildArgs(prompt, system, model);

  console.log(`[proxy] → claude ${args.slice(0, 2).join(' ')} ... (${prompt.length} chars)`);

  try {
    const text = await runClaude(args);
    console.log(`[proxy] ← ${text.slice(0, 80).replace(/\n/g, ' ')}...`);
    res.json(buildAnthropicResponse(text, model));
  } catch (err) {
    console.error('[proxy] CLI error:', err.message);
    res.status(502).json({
      error: { type: 'api_error', message: `Claude CLI failed: ${err.message}` },
    });
  }
});

function formatMessages(messages) {
  // Single message: pass content directly
  if (messages.length === 1) {
    return extractText(messages[0].content);
  }

  // Multi-turn: format history then append current message clearly
  const history = messages.slice(0, -1);
  const current = messages[messages.length - 1];

  const transcript = history
    .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${extractText(m.content)}`)
    .join('\n\n');

  return `Conversation history:\n${transcript}\n\nCurrent message:\n${extractText(current.content)}`;
}

function extractText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(c => c.text || '').join('\n');
  return String(content);
}

function buildArgs(prompt, system, model) {
  const args = ['-p', prompt, '--output-format', 'json'];
  if (system) args.push('--system-prompt', system);
  if (model) args.push('--model', model);
  return args;
}

function runClaude(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(CLAUDE_BIN, args, {
      env: process.env,
      cwd: '/tmp',
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', d => { stdout += d; });
    proc.stderr.on('data', d => { stderr += d; });

    proc.on('close', code => {
      if (code !== 0) {
        return reject(new Error(`exit code ${code}: ${stderr.slice(0, 300)}`));
      }
      try {
        const parsed = JSON.parse(stdout);
        // Claude CLI --output-format json returns { result: "..." }
        resolve(parsed.result ?? parsed.content?.[0]?.text ?? stdout.trim());
      } catch {
        resolve(stdout.trim());
      }
    });

    proc.on('error', err => {
      if (err.code === 'ENOENT') {
        reject(new Error(`claude CLI not found at "${CLAUDE_BIN}". Set CLAUDE_BIN in .env.`));
      } else {
        reject(err);
      }
    });
  });
}

function buildAnthropicResponse(text, model) {
  return {
    id: `msg_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text }],
    model: model || 'claude-sonnet-4-6',
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  };
}

app.listen(PORT, () => {
  console.log(`Claude CLI proxy listening on port ${PORT}`);
  console.log(`  Using: ${CLAUDE_BIN}`);
  console.log(`  Auth:  ${PROXY_API_KEY ? 'API key required' : 'open (no key)'}`);
});
