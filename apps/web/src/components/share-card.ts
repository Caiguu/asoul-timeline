import type { Dynamic } from "@asoul-timeline/shared";
import { apiUrl } from "../api";

// Canvas 生成独立 PNG，避免 DOM 截图依赖与跨域图片污染画布。
export async function createShareCard(item: Dynamic, color: string): Promise<Blob> {
  const width = 720, padding = 36;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  ctx.font = '22px sans-serif';
  const wrap = (text: string, max: number) => {
    const lines: string[] = [];
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const char of paragraph) {
        if (ctx.measureText(line + char).width > max && line) { lines.push(line); line = ""; }
        line += char;
      }
      lines.push(line);
    }
    return lines;
  };
  const loadImage = async (url: string | null): Promise<HTMLImageElement | null> => {
    if (!url) return null;
    try {
      // B站图片通常允许匿名 CORS，优先浏览器直取，避免云端出口被图片 CDN 拒绝。
      try {
        const img = new Image(); img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer"; img.src = url;
        await Promise.race([img.decode(), new Promise((_, reject) => setTimeout(() => reject(Error("image timeout")), 8000))]);
        return img;
      } catch { /* 不支持 CORS 的图片回退到受限代理 */ }
      const res = await fetch(apiUrl(`/api/share-image?url=${encodeURIComponent(url)}`), { signal: AbortSignal.timeout(15000) });
      if (!res.ok) return null;
      const objectUrl = URL.createObjectURL(await res.blob());
      try { const img = new Image(); img.src = objectUrl; await img.decode(); return img; }
      finally { URL.revokeObjectURL(objectUrl); }
    } catch { return null; }
  };
  const urls = [...item.images, ...(item.videoCover ? [item.videoCover] : []), ...(item.forward?.images ?? [])];
  const [avatar, ...images] = await Promise.all([item.authorFace, ...urls].map(loadImage));
  const body = wrap([item.text, item.forward ? `转发 @${item.forward.authorName}\n${item.forward.text}` : ""].filter(Boolean).join("\n\n"), width - padding * 2);
  const schedules = item.resolvedSchedules ?? item.scheduleEntries ?? [];
  const entries = [...(item.scheduleNotice?.entries ?? []), ...schedules];
  const scheduleBlocks = entries.map(s => ({ s, lines: wrap(s.title, width - padding * 2 - 32) }));
  const goodImages = images.filter((img): img is HTMLImageElement => !!img);
  const imageHeights = goodImages.map(img => Math.min(760, (width - padding * 2) * img.height / img.width));
  const noticeLines = item.scheduleNotice ? wrap(`${item.scheduleNotice.kind === "cancel" ? "直播取消" : "直播变更"}：${item.scheduleNotice.summary}`, width - padding * 2) : [];
  const height = 200 + body.length * 32 + noticeLines.length * 32 + scheduleBlocks.reduce((sum, b) => sum + 92 + b.lines.length * 30, 0) + imageHeights.reduce((sum, h) => sum + h + 16, 0) + 120;
  canvas.width = width * 2; canvas.height = height * 2; ctx.scale(2, 2);
  ctx.fillStyle = "#fff8f6"; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#fff"; ctx.fillRect(16, 16, width - 32, height - 32);
  ctx.fillStyle = color; ctx.fillRect(16, 16, width - 32, 8);
  if (avatar) { ctx.save(); ctx.beginPath(); ctx.arc(64, 76, 28, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(avatar, 36, 48, 56, 56); ctx.restore(); }
  ctx.fillStyle = "#333"; ctx.font = 'bold 25px sans-serif'; ctx.fillText(item.authorName, 108, 72);
  ctx.fillStyle = "#888"; ctx.font = '16px sans-serif'; ctx.fillText(new Date(item.createdAt).toLocaleString("zh-CN"), 108, 100);
  let y = 144;
  ctx.font = '22px sans-serif'; ctx.fillStyle = "#333";
  for (const line of noticeLines) { ctx.fillText(line, padding, y); y += 32; }
  if (noticeLines.length) y += 16;
  for (const { s, lines } of scheduleBlocks) {
    const h = 76 + lines.length * 30;
    ctx.fillStyle = s.status === "cancelled" ? "#eee" : "#fff2e9"; ctx.fillRect(padding, y, width - padding * 2, h);
    ctx.fillStyle = s.status === "cancelled" ? "#888" : color; ctx.fillRect(padding, y, 4, h);
    ctx.fillStyle = "#555"; ctx.font = '17px sans-serif'; ctx.fillText(s.status === "cancelled" ? "直播取消" : "直播预告", padding + 16, y + 25);
    ctx.font = '22px sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, padding + 16, y + 55 + i * 30);
      if (s.status === "cancelled") { ctx.fillRect(padding + 16, y + 47 + i * 30, ctx.measureText(line).width, 1); }
    });
    ctx.font = '16px sans-serif'; ctx.fillText(`${new Date(s.liveTime).toLocaleString("zh-CN")} · ${s.participants.map(p => p.name).join(" + ")}`, padding + 16, y + h - 12);
    y += h + 16;
  }
  ctx.fillStyle = "#333"; ctx.font = '22px sans-serif';
  for (const line of body) { ctx.fillText(line, padding, y + 22); y += 32; }
  y += 20;
  goodImages.forEach((img, i) => { ctx.drawImage(img, padding, y, width - padding * 2, imageHeights[i]); y += imageHeights[i] + 16; });
  ctx.fillStyle = color; ctx.font = 'bold 20px sans-serif'; ctx.fillText("A-SOUL Timeline", padding, y + 30);
  ctx.fillStyle = "#888"; ctx.font = '15px sans-serif'; ctx.fillText("timeline.asoul.app · 动态与直播日程", padding, y + 56);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error("图片生成失败")), "image/png"));
}
