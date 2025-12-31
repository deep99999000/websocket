function parseAIJson(mdString) {
  const cleaned = mdString.replace(/```json\s*|```/g, "").trim();
  return JSON.parse(cleaned);
}
export default parseAIJson