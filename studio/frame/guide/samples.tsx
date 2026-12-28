/* Small samples for the choices in Studio's panel. They're drawn here once, from the same parts as the screens, and handed over as they
   are: which way a part looks is only CSS, so the panel dresses each one in its own choice */
import * as React from "react"
import { flushSync } from "react-dom"
import type { Root } from "react-dom/client"
import { UploadIcon } from "@/components/icons"
import { PageFooter } from "@/components/page-footer"
import { SideMenu } from "@/components/side-menu"
import { TopBar } from "@/components/top-bar"
import { Accordion, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload } from "@/components/upload"
import { tellBoard } from "../board"
import { Face, ToastBox, TipBox } from "./small"
import { wordsOf, type AppGuide } from "./words"

/* By the key of the choice. Two parts share "bar", so there it's part.key */
function samplesOf(guide: AppGuide): Record<string, React.ReactNode> {
  const w = wordsOf(guide), two = (n: number) => w.links.slice(0, n).map((name, i) => ({ to: String(i), name }))
  const top = <TopBar brand={w.brand} home="" at="0" links={two(2)} className="min-h-14 gap-4 px-3" />
  const side = <SideMenu brand={w.brand} home="" at="0" links={two(2).map((l, i) => ({ ...l, Icon: (guide.icons ?? [UploadIcon])[i % (guide.icons?.length || 1)] }))} className="static h-auto px-2 py-3 [&_[data-slot=brand]]:pb-3" />
  return {
    link: <a data-slot="link" className="text-link underline underline-offset-3">{w.link}</a>,
    button: <Button>{w.main}</Button>, btn2: <Button variant="secondary">{w.other}</Button>,
    field: <Input defaultValue={w.field.value} readOnly />,
    check: <><Checkbox defaultChecked /><Checkbox /></>, radio: <RadioGroup defaultValue="0" className="flex gap-3"><RadioGroupItem value="0" /><RadioGroupItem value="1" /></RadioGroup>, switch: <><Switch defaultChecked /><Switch /></>,
    drop: <Upload title={w.file.title} className="min-h-16 gap-3 p-3" />,
    nav: top, "navs.bar": top, side, "sides.bar": side,
    tabs: <Tabs defaultValue="0"><TabsList>{w.tabs.slice(0, 2).map((t, i) => <TabsTrigger key={t} value={String(i)}>{t}</TabsTrigger>)}</TabsList></Tabs>,
    foot: <PageFooter brand={w.brand} picture={guide.footPicture} links={two(2)} className="w-full px-0 pb-0" />,
    card: <Card className="w-full py-4"><CardHeader className="px-4"><b className="font-bold">{w.card.name}</b><CardDescription>{w.card.over}</CardDescription></CardHeader></Card>,
    table: <Table><TableBody>{w.table.rows.slice(0, 3).map((t, i) => <TableRow key={t}><TableCell className="h-9">{w.people[i].split(" ")[0]}</TableCell><TableCell className="h-9">{t}</TableCell></TableRow>)}</TableBody></Table>,
    tag: <Badge variant="success">{w.tags.find(([, kind]) => kind === "success")?.[0] ?? w.tags[0][0]}</Badge>,
    ava: <><Face name={w.people[0]} photo={w.faces[0]} /><Face name={w.people[2]} /></>,
    prog: <Progress value={62} steps={14} />,
    faq: <Accordion type="single" className="w-full">{w.questions.slice(0, 2).map(([q], i) => <AccordionItem key={q} value={String(i)}><AccordionTrigger>{q}</AccordionTrigger></AccordionItem>)}</Accordion>,
    faqi: <Accordion type="single"><AccordionItem value="0" className="border-0 bg-transparent! p-0!"><AccordionTrigger>{" "}</AccordionTrigger></AccordionItem></Accordion>,
    toast: <ToastBox text={w.toast.text} />, tip: <TipBox text={w.tip} />, busy: <Button data-working><span>{w.save}</span></Button>,
    high: <mark className="g-mark">{w.chosen}</mark>, ring: <span className="g-ring"><Button variant="secondary">{w.save}</Button></span>,
    ...guide.samples,
  }
}

/* Pictures are given with their whole address, and what the parts say about themselves to a browser is left out */
export function handOver(root: Root, page: HTMLElement, guide: AppGuide) {
  const samples = samplesOf(guide)
  flushSync(() => root.render(<>{Object.entries(samples).map(([key, sample]) => <div key={key} data-key={key}>{sample}</div>)}</>))
  setTimeout(() => {
    page.querySelectorAll("[id], [for]").forEach((el) => { el.removeAttribute("id"); el.removeAttribute("for") })
    page.querySelectorAll<HTMLInputElement>("input").forEach((el) => el.setAttribute("value", el.value))
    tellBoard({ samples: Object.fromEntries([...page.children].map((el) => [(el as HTMLElement).dataset.key!, el.innerHTML])) })
  }, 60)
}
