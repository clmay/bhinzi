// Choosing what a bag wears: from a photo of it, from a few to start with, or by moving the colours themselves.
import { createSignal, For, Show, untrack } from 'solid-js';
import { type Dot, dotColour, type Hue, type Mix, mixFrom, mixOf, PRESETS, surprise, wear, write } from '../colour';
import { draftOf } from '../draft';
import { Icon } from '../icons';
import { openSheet } from '../nav';
import { Weave } from '../scene';
import { Choice, toast } from '../ui';

const WIDE = 180;
const HIGH = 100;

/** The middle of a picture, small: the bag is there, and the table it stands on mostly isn't. */
async function look(file: File): Promise<Mix | null> {
  const picture = await createImageBitmap(file);
  const canvas = Object.assign(document.createElement('canvas'), { width: 72, height: 72 });
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const { width: w, height: h } = picture;
  ctx.drawImage(picture, w * 0.2, h * 0.2, w * 0.6, h * 0.6, 0, 0, 72, 72);
  picture.close();
  return mixFrom(ctx.getImageData(0, 0, 72, 72).data);
}

/** Every hue across, and pale to deep going down, with a dot for each colour of the bag. */
function Field(props: { mix: Mix; onMove: (dots: Dot[]) => void; onDone: () => void }) {
  let box!: HTMLDivElement;
  let held: number | null = null;
  const to = (i: number, d: Dot) =>
    props.onMove(props.mix.dots.map((x, k) => (k === i ? { h: (Math.round(d.h) + 360) % 360, t: Math.round(Math.min(99, Math.max(0, d.t))) } : x)));
  const follow = (i: number, e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    to(i, { h: Math.min(359, Math.max(0, ((e.clientX - r.left) / r.width) * 360)), t: ((e.clientY - r.top) / r.height) * 99 });
  };
  const paint = (el: HTMLCanvasElement, vivid: number) => {
    const ctx = el.getContext('2d')!;
    const all = ctx.createImageData(WIDE, HIGH);
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) all.data.set([...dotColour({ h: x * 2, t: y }, vivid), 255], 4 * (y * WIDE + x));
    ctx.putImageData(all, 0, 0);
  };
  return (
    <div class="mixer" ref={(el) => (box = el)}>
      <For each={[props.mix.vivid]}>{(vivid) => <canvas width={WIDE} height={HIGH} aria-hidden="true" ref={(el) => paint(el, vivid)} />}</For>
      <For each={props.mix.dots} keyed={false}>
        {(d, i) => (
          <button
            type="button"
            class={['dot', { deep: d().t >= 50 }]}
            style={{ left: `${d().h / 3.6}%`, top: `${d().t}%`, background: `rgb(${dotColour(d(), props.mix.vivid).join(' ')})` }}
            aria-label={`Colour ${i + 1}. Hue ${d().h} of 360, depth ${d().t} of 99. Arrow keys move it.`}
            onPointerDown={(e) => {
              held = i;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => held === i && follow(i, e)}
            onPointerUp={() => {
              held = null;
              props.onDone();
            }}
            onPointerCancel={() => {
              held = null;
              props.onDone();
            }}
            onKeyDown={(e) => {
              const [h, t] = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key] ?? [0, 0];
              if (!h && !t) return;
              e.preventDefault();
              to(i, { h: d().h + h, t: d().t + t });
              props.onDone();
            }}
          >
            {i + 1}
          </button>
        )}
      </For>
    </div>
  );
}

function Picker(props: { name: string; roaster: string; hue: Hue; onChange: (hue: Hue) => void }) {
  // Moves with the finger, and is kept once that lets go.
  const [moving, setMoving] = createSignal<Mix | null>(null);
  const mix = () => moving() ?? mixOf(props.hue);
  const hue = () => (moving() ? write(moving()!) : props.hue);
  const keep = (m: Mix) => props.onChange(write(m));
  // A signal reads back its old value until the event is over, and a key moves and lets go in one.
  let last: Mix | null = null;
  const move = (m: Mix) => {
    last = m;
    setMoving(m);
  };
  const settle = () => {
    if (last) keep(last);
    last = null;
    setMoving(null);
  };
  let photo!: HTMLInputElement;
  return (
    <>
      <div class="card banner" {...wear(hue())}>
        <span>
          <Show when={props.roaster}>
            <span class="roaster">{props.roaster}</span>
          </Show>
          <strong class="banner-name">{props.name || 'Your coffee'}</strong>
        </span>
        <Weave hue={hue()} />
      </div>
      <div class="actions">
        <button type="button" class="btn" onClick={() => photo.click()}>
          <Icon name="camera" size={20} /> From a photo
        </button>
        <button type="button" class="btn" onClick={() => keep(surprise())}>
          Surprise me
        </button>
      </div>
      <input
        ref={(el) => (photo = el)}
        type="file"
        accept="image/*"
        aria-label="Photo of the bag"
        hidden
        onChange={async (e) => {
          const el = e.currentTarget;
          const file = el.files?.[0];
          if (!file) return;
          const found = await look(file).catch(() => null);
          if (found) keep(found);
          else toast("That photo couldn't be read.");
          el.value = '';
        }}
      />
      <p class="hint">Fill the picture with the label. It never leaves this device.</p>
      <div class="hues" role="group" aria-label="Start from">
        <For each={PRESETS}>
          {(p) => (
            <button type="button" class="swatch" {...wear(p.hue)} aria-label={p.name} aria-pressed={hue() === p.hue ? 'true' : 'false'} onClick={() => props.onChange(p.hue)}>
              <Icon name="check" size={18} />
            </button>
          )}
        </For>
      </div>
      <Choice
        label="How many colours"
        options={[{ value: 1, label: 'One' }, { value: 2, label: 'Two' }, { value: 3, label: 'Three' }]}
        value={mix().dots.length}
        onChange={(n) => {
          const { vivid, dots } = mix();
          const more = dots.slice(0, n);
          while (more.length < n) more.push({ h: (more[more.length - 1].h + 35) % 360, t: more[more.length - 1].t });
          if (n !== dots.length) keep({ vivid, dots: more });
        }}
      />
      <Field mix={mix()} onMove={(dots) => move({ vivid: mix().vivid, dots })} onDone={settle} />
      <label class="field">
        <span class="label">Muted to vivid</span>
        <input type="range" class="vivid" min="0" max="100" step="5" value={mix().vivid} onInput={(e) => move({ ...mix(), vivid: Number(e.currentTarget.value) })} onChange={settle} />
      </label>
    </>
  );
}

/** The bag's colours as they are, and the way to change them. */
export function ColourField(props: { name: string; roaster: string; hue: Hue; onChange: (hue: Hue) => void }) {
  const open = () => {
    const draft = draftOf({ hue: untrack(() => props.hue) });
    openSheet({
      title: 'Colour',
      form: { changed: draft.changed, word: () => 'Use this colour', save: () => props.onChange(draft.now().hue) },
      view: () => <Picker name={props.name} roaster={props.roaster} hue={draft.it().hue} onChange={(hue) => draft.edit({ hue })} />,
    });
  };
  return (
    <div class="field">
      <span class="label">Colour</span>
      <button type="button" class="swatch wide" {...wear(props.hue)} onClick={open}>
        Change the colour
      </button>
    </div>
  );
}
