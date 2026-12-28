/* The parts that are values, not things: colors, sizes, distances, corners. They're drawn again whenever the look changes */
import * as React from "react"
import { useLook } from "@/lib/studio"
import { colorsOf, cornersOf, isText, lineOf, sizeOf, spacesOf } from "../../look/look.mjs"
import { SWATCHES } from "../../look/parts.mjs"
import { rulesOf, ownRules } from "../../look/rules.mjs"
import { currentLook } from "../look"
import type { Words } from "./words"

/* What a size is for. h6 is there for the odd small heading, so it's the one that says so */
const SIZES: [string, string, string][] = [["big", "The big one", "The first page, big numbers"], ["h1", "H1", "Name of a page"], ["h2", "H2", "A part of the page"], ["h3", "H3", "Name of a card or a panel"], ["h4", "H4", "Inside a part"], ["h5", "H5", "Over a group of choices"], ["text", "Text", "Everything people read"], ["small", "Small", "Tags, times, names of columns"], ["tiny", "Tiny", "Menus on a phone"]]

export const valuesShown = (app: Record<string, any>, w: Words): Record<string, React.ComponentType> => ({
  color: () => {
    useLook()
    const colors: Record<string, string> = colorsOf(currentLook())
    return <>{SWATCHES.map(([group, list]: any) => <div key={group} className="g-colors"><h4>{group}</h4><div>{list.map(([id, name]: string[]) => <button type="button" key={id} data-piece={id}><i style={{ background: colors[id] }} /><b>{name}</b><code>{colors[id]}</code></button>)}</div></div>)}</>
  },
  font: () => {
    useLook()
    const look = currentLook()
    return <div className="g-sizes">{SIZES.map(([id, name, what]) => {
      const px = sizeOf(look, id), text = isText(id), line = text ? look.line : `${lineOf(px)}px`
      return <button type="button" key={id} data-piece={id}><small><b>{name}</b>{what}</small><span className={text ? "" : "g-head"} style={{ fontSize: px, lineHeight: line, letterSpacing: text ? 0 : `var(--size-${id}-track)` }}>{w.sizes[id]}</span><code>{px} / {text ? Math.round(px * look.line) : lineOf(px)}</code></button>
    })}</div>
  },
  space: () => { useLook(); return <div className="g-spaces">{spacesOf(currentLook()).map((n: number, i: number) => <span key={i}><i style={{ width: n, height: n }} />{n}</span>)}</div> },
  shape: () => { useLook(); const corner = cornersOf(currentLook()); return <div className="g-corners">{([["Buttons, fields", corner.control], ["Rows, notes", corner.row], ["Cards", corner.card]] as [string, number][]).map(([name, px]) => <span key={name}><i style={{ borderRadius: px }} /><b>{name}</b>{px} px</span>)}</div> },
  wide: () => { useLook(); const { wide } = currentLook(); return <div className="g-wide" style={{ ["--part" as string]: `${(wide / 1600) * 100}%` }}><i>{wide} px</i><p>Next to a screen that's 1600 px wide</p></div> },
  rules: () => {
    useLook()
    const look = currentLook(), rules = rulesOf(app, look), block = (name: string, list: string[][]) => !!list.length && <div key={name}><h4>{name}</h4><ul>{list.map(([rule, why]) => <li key={rule}><b>{rule}</b>{why && <span>{why}</span>}</li>)}</ul></div>
    return <div className="g-rules">{block("Yours", ownRules(look).map((r: string) => [r]))}{["always", "never"].map((kind) => block(kind === "always" ? "Always" : "Never", rules.filter((r: any) => r.kind === kind).map((r: any) => [r.rule, r.why])))}</div>
  },
})
