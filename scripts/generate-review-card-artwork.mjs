import { mkdir, writeFile } from "node:fs/promises";

const reviews = [
  ["pooja-shankar", "Pooja Shankar", "Thank you soo much for your support and services, we are happy with software it's a very easy and understandable the process for work."],
  ["thenn-nadu", "Thenn Nadu", "Cenexa system has custom made as per our requirements in Malaysia. Easy access and made our work easy. Good job."],
  ["fiyaza", "fiyaza", "Very friendly and easy-to-use billing app. The team provided excellent service and set up the invoice system perfectly on my phone. They were very friendly, helpful, and explained everything clearly. Really happy with their service. Highly recommended! 👍"],
  ["bose-venkadesan", "Bose Venkadesan", "Cenexa system very professional work and more passionate, i found them on Instagram i had explained about my needs accordingly he suggested advanced many futures in the software for my cake shop eventually completed by them, all the work ..."],
  ["gokul-m", "Gokul M", 'I highly recommend Cenexa system as a software creator. And their communication was excellent. They kept us updated at every stage of the development process and quickly addressed any bugs or revisions. A truly seamless experience."'],
  ["nanthini-ramesh", "NANTHINI RAMESH", "We are very happy with the service provided by the Cenexa team. They explained everything clearly and patiently, making it easy for us to understand and use the textile shop billing software. They prepared the software according to our requirements. Thank you for your excellent support and service"],
];

function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function wrap(text, maxChars = 40) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxChars) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

await mkdir("public/reviews/cards", { recursive: true });
for (const [slug, name, text] of reviews) {
  const lines = wrap(text);
  const reviewLines = lines.map((line, index) => `<tspan x="72" dy="${index === 0 ? 0 : 45}">${escapeXml(line)}</tspan>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="660" viewBox="0 0 840 660" role="img" aria-label="Google review from ${escapeXml(name)}">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#f7faff"/></linearGradient></defs>
  <rect x="2" y="2" width="836" height="656" rx="28" fill="url(#bg)" stroke="#d9e3f3" stroke-width="2"/>
  <text x="72" y="92" fill="#6f99e8" font-family="Georgia,serif" font-size="78" font-weight="700">“</text>
  <text x="72" y="153" fill="#334761" font-family="Arial,Helvetica,sans-serif" font-size="32" font-weight="400" letter-spacing=".1">${reviewLines}</text>
  <path d="M72 546H768" stroke="#dce5f1" stroke-width="2"/>
  <text x="72" y="598" fill="#162d50" font-family="Arial,Helvetica,sans-serif" font-size="27" font-weight="700">${escapeXml(name)}</text>
  <text x="72" y="638" fill="#d99a17" font-family="Arial,Helvetica,sans-serif" font-size="28" letter-spacing="4">★★★★★</text>
</svg>`;
  await writeFile(`public/reviews/cards/${slug}.svg`, svg, "utf8");
}
