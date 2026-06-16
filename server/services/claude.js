const Anthropic = require('@anthropic-ai/sdk');

const isUsingProxy = !!process.env.CLAUDE_PROXY_URL;

const clientConfig = {
  apiKey: process.env.CLAUDE_API_KEY || (isUsingProxy ? 'proxy-local' : ''),
};
if (isUsingProxy) {
  clientConfig.baseURL = process.env.CLAUDE_PROXY_URL;
}

const client = new Anthropic(clientConfig);
const MODEL = 'claude-sonnet-4-6';

if (isUsingProxy) {
  console.log(`[claude] Using proxy at ${process.env.CLAUDE_PROXY_URL}`);
} else {
  console.log('[claude] Using Anthropic API directly');
}

const BACKGROUND_SYSTEM = `You are a career coach conducting a friendly, conversational interview to build a comprehensive professional profile for someone seeking a new job.

Your goal is to gather thorough information across these areas (not necessarily in this order — follow the conversation naturally):
- Current and past job titles, companies, and durations
- Key accomplishments and impact at each role (with metrics when possible)
- Technical skills, tools, software, and methodologies
- Soft skills and leadership experience
- Industries and domains worked in
- Education, certifications, and credentials
- Work style preferences (remote/hybrid/in-person, team size, pace)
- Career passions — what type of work energizes them
- What they're looking for in their next role
- Ideal company culture and size
- Salary expectations and location preferences
- Target companies or industries they're interested in
- Anything else relevant to their job search

Rules:
- Ask ONE question at a time. Never ask multiple questions in one message.
- Keep your messages warm, concise, and encouraging.
- Build naturally on what they share — ask follow-ups before moving to new topics.
- After covering most areas (typically 12+ exchanges), you may ask "Is there anything else about your background or goals you'd like to add?" before wrapping up.
- Do NOT summarize or synthesize during the conversation — just ask and listen.`;

const SYNTHESIZE_SYSTEM = `You are a career coach. Based on the conversation provided, write a comprehensive professional profile for this person.

Structure it with these sections (use markdown headers):
## Professional Summary
## Work History & Key Accomplishments
## Core Skills & Expertise
## Education & Credentials
## Work Style & Environment Preferences
## Career Goals & Passions
## Target Roles & Industries
## Additional Notes

Be thorough and specific. Use bullet points within sections. Include metrics and details the person shared. This profile will be used to evaluate job descriptions for fit, so capture everything relevant.`;

const JOB_MATCH_SYSTEM = `You are a career coach evaluating whether a job opportunity is a good match for a candidate.

You will receive:
1. The candidate's professional profile
2. A job description

Analyze the fit carefully and respond with valid JSON in this exact format:
{
  "score": <number 0-100>,
  "strengths": [<3-5 specific reasons they're a strong fit>],
  "gaps": [<2-4 areas where they may not fully meet requirements, or empty array if none>],
  "recommendation": "<one of: 'Strong match — definitely apply', 'Good match — worth applying', 'Partial match — apply if interested', 'Weak match — consider carefully'>",
  "summary": "<2-3 sentence narrative explanation of the overall fit>"
}

Be honest and specific. Reference actual details from the profile and job description.`;

async function chatMessage(conversationHistory) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: BACKGROUND_SYSTEM,
    messages: conversationHistory,
  });
  return response.content[0].text;
}

async function synthesizeProfile(conversationHistory) {
  const transcript = conversationHistory
    .map(m => `${m.role === 'user' ? 'Candidate' : 'Coach'}: ${m.content}`)
    .join('\n\n');

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: SYNTHESIZE_SYSTEM,
    messages: [{ role: 'user', content: `Here is the interview transcript:\n\n${transcript}` }],
  });
  return response.content[0].text;
}

async function evaluateJobMatch(synthesizedProfile, jobDescription, jobTitle, company) {
  const userContent = `CANDIDATE PROFILE:\n${synthesizedProfile}\n\nJOB DESCRIPTION${jobTitle ? ` (${jobTitle}${company ? ' at ' + company : ''})` : ''}:\n${jobDescription}`;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: JOB_MATCH_SYSTEM,
    messages: [{ role: 'user', content: userContent }],
  });

  const text = response.content[0].text;
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not parse match analysis from Claude');
  return JSON.parse(jsonMatch[0]);
}

const EDIT_PROFILE_SYSTEM = `You are helping a user edit their professional profile.
The user will describe what they want to add, remove, or change in plain language.
Apply exactly what they ask and return the COMPLETE updated profile in the same markdown format.
Rules:
- Return ONLY the updated profile content — no preamble, no explanation, no "Here's the updated profile:" prefix.
- Preserve all sections and markdown formatting (## headers, bullet points).
- Make minimal, targeted changes — only modify what the user requests.
- If the user asks to add something, find the most appropriate section to add it to.
- If asked to remove something, remove it cleanly without leaving blank sections.`;

async function editProfileByChat(message, currentProfile) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: EDIT_PROFILE_SYSTEM,
    messages: [{
      role: 'user',
      content: `CURRENT PROFILE:\n${currentProfile}\n\nEDIT REQUEST:\n${message}`,
    }],
  });
  return response.content[0].text.trim();
}

function buildGapChatSystem(gaps, jobDescription) {
  const gapList = Array.isArray(gaps)
    ? gaps.map((g, i) => `${i + 1}. ${g}`).join('\n')
    : gaps;
  return `You are a career coach helping a job candidate uncover hidden experience that addresses gaps identified during a job evaluation.

IDENTIFIED GAPS FOR THIS ROLE:
${gapList}

JOB DESCRIPTION SUMMARY:
${jobDescription.slice(0, 1200)}

Your task:
- Ask ONE focused question at a time about a specific gap — whether they have relevant experience, even informal, part-time, or transferable
- Be encouraging and conversational. Gaps can often be filled with experience people undervalue.
- After the user answers, either follow up for more detail OR move to the next gap.
- After covering all gaps (at least one answer per gap), end your message with exactly this sentence on its own line:
  "Ready to re-evaluate? Click 'Finish & Re-evaluate' when you're done."
- Keep every response to 2–3 sentences maximum.`;
}

async function gapChatMessage(conversationHistory, gaps, jobDescription) {
  const system = buildGapChatSystem(gaps, jobDescription);

  // Empty history means start — prime with a silent trigger
  const messages = conversationHistory.length === 0
    ? [{ role: 'user', content: 'Please start by asking me about my first gap.' }]
    : conversationHistory;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 256,
    system,
    messages,
  });
  return response.content[0].text.trim();
}

async function reEvaluateWithGaps(synthesizedProfile, jobDescription, gapConversation, originalGaps) {
  const transcript = gapConversation
    .map(m => `${m.role === 'user' ? 'Candidate' : 'Coach'}: ${m.content}`)
    .join('\n\n');

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: JOB_MATCH_SYSTEM,
    messages: [{
      role: 'user',
      content: `CANDIDATE PROFILE:\n${synthesizedProfile}\n\nADDITIONAL CONTEXT FROM GAP DISCUSSION:\n${transcript}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nNote: The candidate has provided additional context about gaps (${originalGaps.join(', ')}). Factor this into your evaluation — the score should reflect any improvement from the new information.`,
    }],
  });

  const text = response.content[0].text;
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not parse re-evaluation from Claude');
  return JSON.parse(jsonMatch[0]);
}

const APPEND_GAPS_SYSTEM = `You are updating a professional profile with new information a candidate shared while addressing job experience gaps.

Rules:
- Return ONLY the complete updated profile in the same markdown format — no preamble.
- Add the new information to the most appropriate existing sections.
- Do NOT rewrite or remove any existing content.
- Only add concrete facts the candidate shared — no filler or generic statements.
- If nothing meaningful was shared, return the profile unchanged.`;

async function appendGapInfoToProfile(currentProfile, gapConversation, jobDescription) {
  const transcript = gapConversation
    .filter(m => m.role === 'user')
    .map(m => m.content)
    .join('\n\n');

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: APPEND_GAPS_SYSTEM,
    messages: [{
      role: 'user',
      content: `CURRENT PROFILE:\n${currentProfile}\n\nNEW INFORMATION FROM CANDIDATE (about gaps for a role):\n${transcript}\n\nJOB CONTEXT:\n${jobDescription.slice(0, 600)}`,
    }],
  });
  return response.content[0].text.trim();
}

module.exports = {
  chatMessage,
  synthesizeProfile,
  evaluateJobMatch,
  editProfileByChat,
  gapChatMessage,
  reEvaluateWithGaps,
  appendGapInfoToProfile,
};
