import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import jsQR from "jsqr";
import { Download, ImagePlus, Share2 } from "lucide-react";
import { food } from "./api";
import type { Recipe } from "./model";

// QR symbols carry only the same public code that can be entered by hand.
// Both routes still require a fresh preview and explicit confirmation.
function symbol(code: string) {
  const qr = qrcode(0, "M");
  qr.addData(code, "Byte");
  qr.make();
  return qr;
}
export function CodeImage({ code }: { code: string }) {
  const src = useMemo(() => {
    const qr = symbol(code);
    const size = (qr.getModuleCount() + 8) * 6;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    drawQR(canvas.getContext("2d")!, qr, 0, 0, 6);
    return canvas.toDataURL("image/png");
  }, [code]);
  return (
    <img
      className="transfer-qr"
      src={src}
      alt="QR code for the myChef code below"
    />
  );
}

async function decode(file: File) {
  if (
    file.size > 12 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("Use a JPEG, PNG or WebP up to 12 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const { width, height, data } = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const value = jsQR(data, width, height, {
      inversionAttempts: "dontInvert",
    })?.data;
    if (
      value &&
      value.length <= 650 &&
      /^MC1\/[RW]\/[a-z0-9.,/-]+$/.test(value)
    )
      return value;
    throw Error(
      "Couldn't find a myChef code. Use a clear picture or paste the code below.",
    );
  } finally {
    bitmap.close();
  }
}

export function ReadImage({
  setCode,
  disabled,
}: {
  setCode: (v: string) => void;
  disabled: boolean;
}) {
  const [error, fail] = useState(""),
    [pending, wait] = useState(false);
  return (
    <div>
      <label className="secondary file-label">
        <ImagePlus />
        {pending ? "Reading..." : "Read a dinner card or QR"}
        <input
          className="sr"
          type="file"
          disabled={pending || disabled}
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file) return;
            wait(true);
            fail("");
            try {
              setCode(await decode(file));
            } catch (err) {
              fail(
                err instanceof DOMException
                  ? "Use a clear photo or paste the code below."
                  : (err as Error).message,
              );
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <small>
        The picture stays on this device. Review the code before saving.
      </small>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
    </div>
  );
}

function writeLines(
  c: CanvasRenderingContext2D,
  text: string,
  start: number,
  width: number,
  height: number,
  max: number,
) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (c.measureText(next).width <= width) line = next;
    else {
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (c.measureText(line + char).width > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    const chars = Array.from(lines[max - 1]);
    while (chars.length && c.measureText(chars.join("") + "...").width > width)
      chars.pop();
    lines[max - 1] = chars.join("").trim() + "...";
  }
  lines.slice(0, max).forEach((s, i) => c.fillText(s, 60, start + height * i));
  return start + Math.min(max, lines.length) * height;
}

async function renderCard(
  recipe: Recipe,
  photo: string | undefined,
  tip: string,
) {
  const img = new Image();
  if (photo) img.crossOrigin = "use-credentials";
  img.src = photo || food(recipe.image);
  await img.decode();
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fbfaf6";
  c.fillRect(0, 0, 1080, 1350);
  const scale = Math.max(1080 / img.naturalWidth, 700 / img.naturalHeight);
  const w = img.naturalWidth * scale,
    h = img.naturalHeight * scale;
  c.save();
  c.beginPath();
  c.rect(0, 0, 1080, 700);
  c.clip();
  c.drawImage(img, (1080 - w) / 2, (700 - h) / 2, w, h);
  c.restore();
  c.fillStyle = "#174c3b";
  c.beginPath();
  c.roundRect(50, 45, 245, 92, 46);
  c.fill();
  c.font = "650 48px Fraunces, Georgia, serif";
  c.fillStyle = "#fff5dc";
  c.fillText("myChef", 80, 105);
  c.font = "700 27px DM, sans-serif";
  c.fillStyle = "#496557";
  c.fillText(photo ? "FROM MY KITCHEN" : "RECIPE ILLUSTRATION", 60, 771);
  c.font = "650 66px Fraunces, Georgia, serif";
  c.fillStyle = "#163c30";
  const y = writeLines(c, recipe.name, 855, 960, 73, 2);
  c.fillStyle = "#435a4f";
  c.font = "500 36px DM, sans-serif";
  const note =
    tip.trim() ||
    (recipe.substitution
      ? "I used " +
        recipe.substitution.to +
        " in place of " +
        recipe.substitution.from +
        "."
      : recipe.cuisine + "  /  About " + recipe.prep_time_minutes + " minutes");
  writeLines(c, note, y, 960, 47, y > 950 ? 2 : 3);
  c.fillStyle = "#174c3b";
  c.fillRect(0, 1100, 1080, 250);
  c.fillStyle = "#ffdb86";
  c.font = "650 41px Fraunces, Georgia, serif";
  c.fillText("Make it your own", 60, 1190);
  c.fillStyle = "#fff";
  c.font = "500 30px DM, sans-serif";
  c.fillText("In myChef, open Friends, choose Open a code", 60, 1249);
  c.fillText("and select this image to see the recipe.", 60, 1290);
  const qr = symbol("MC1/R/" + recipe.id);
  const n = qr.getModuleCount(),
    unit = Math.floor(222 / (n + 8)),
    size = unit * (n + 8);
  const left = 935 - Math.floor(size / 2),
    top = 1225 - Math.floor(size / 2);
  drawQR(c, qr, left, top, unit);
  return canvas.toDataURL("image/png");
}
function drawQR(
  c: CanvasRenderingContext2D,
  qr: ReturnType<typeof symbol>,
  left: number,
  top: number,
  unit: number,
) {
  const n = qr.getModuleCount(),
    size = (n + 8) * unit;
  c.fillStyle = "#fff";
  c.fillRect(left, top, size, size);
  c.fillStyle = "#101b16";
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++)
      if (qr.isDark(row, col))
        c.fillRect(left + (4 + col) * unit, top + (4 + row) * unit, unit, unit);
}

export function DinnerCard({
  recipe,
  photo,
}: {
  recipe: Recipe;
  photo?: string;
}) {
  const [tip, edit] = useState(""),
    [include, toggle] = useState(false);
  const [preview, set] = useState<{
      image: string;
      tip: string;
      source?: string;
    }>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const source = include ? photo : undefined;
  const image =
    preview?.tip === tip && preview.source === source
      ? preview.image
      : undefined;
  async function create() {
    fail("");
    wait(true);
    try {
      set({ image: await renderCard(recipe, source, tip), tip, source });
    } catch {
      fail(
        "Couldn't create the card. Try again using the recipe illustration.",
      );
    } finally {
      wait(false);
    }
  }
  async function share() {
    if (!image) return;
    try {
      const bytes = Uint8Array.from(atob(image.split(",")[1]), (c) =>
        c.charCodeAt(0),
      );
      const files = [
        new File([bytes], "myChef-dinner.png", { type: "image/png" }),
      ];
      if (!navigator.canShare?.({ files })) throw Error();
      await navigator.share({ files });
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        fail("Use Download card to send the picture.");
    }
  }
  return (
    <details className="inset">
      <summary>Make a dinner card</summary>
      <div className="stack">
        <small>
          Send a picture with a scannable recipe. Only the image, recipe and tip
          below go on the card. Check the preview for personal details.
        </small>
        {photo && (
          <label className="check">
            <input
              type="checkbox"
              checked={include}
              onChange={(e) => toggle(e.target.checked)}
            />
            Use my meal photo
          </label>
        )}
        <label>
          Tip for a friend (optional)
          <textarea
            rows={2}
            maxLength={100}
            placeholder="I added lime just before serving."
            value={tip}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        {image ? (
          <>
            <img
              className="dinner-card"
              src={image}
              alt={
                "Dinner card for " +
                recipe.name +
                (tip.trim() ? ". " + tip : "")
              }
            />
            <div className="actions">
              <a className="primary" download="myChef-dinner.png" href={image}>
                <Download />
                Download card
              </a>
              {typeof navigator.share === "function" && (
                <button className="secondary" onClick={share}>
                  <Share2 />
                  Share card
                </button>
              )}
            </div>
          </>
        ) : (
          <button className="secondary" onClick={create} disabled={busy}>
            Preview card
          </button>
        )}
        {error && (
          <p role="alert" className="warning">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
