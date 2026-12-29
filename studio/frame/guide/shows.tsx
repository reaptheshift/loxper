/* How the style guide shows each part, by its id in look/parts.mjs. They're the same files the screens are made of */
import * as React from "react"
import { UploadIcon, PlusIcon } from "@/components/icons"
import * as ICONS from "@/components/icons"
import { PageFooter } from "@/components/page-footer"
import { SideMenu } from "@/components/side-menu"
import { TopBar } from "@/components/top-bar"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Upload } from "@/components/upload"
import { Beside, Face, OnOff, Quiet, Row, SIGNS, Tick, TipBox } from "./small"
import type { AppGuide, Words } from "./words"

const { sign: _, ...PART_ICONS } = ICONS
const narrow = "max-w-[300px]"

export const showsOf = (w: Words, guide: AppGuide): Record<string, React.ComponentType> => ({
  text: () => <div className="grid max-w-[62ch] gap-4"><p>{w.text[0]}</p><p className="text-muted-foreground">{w.text[1]}</p><p className="text-sm">{w.text[2]}</p></div>,
  links: () => <Row><a data-slot="link" tabIndex={0} className="cursor-pointer text-link underline underline-offset-3">{w.link}</a></Row>,
  icons: () => <div className="flex flex-wrap gap-x-8 gap-y-6">{[...(guide.icons ?? []), ...Object.values(PART_ICONS)].map((Icon, i) => <Icon key={i} />)}</div>,
  button: () => <div className="grid gap-6"><Row><Button>{w.main}</Button><Button variant="secondary">{w.other}</Button><Button variant="secondary"><PlusIcon />{w.add}</Button></Row><Row><Button disabled>{w.off}</Button><Quiet>Not ready to be pressed yet</Quiet></Row></div>,
  input: () => <Row top>
    <Field className={narrow}><FieldLabel htmlFor="g-name">{w.field.name}</FieldLabel><Input id="g-name" defaultValue={w.field.value} /></Field>
    <Field className={narrow}><FieldLabel htmlFor="g-mail">{w.field.mail}</FieldLabel><Input id="g-mail" placeholder={w.field.hint} /></Field>
    <Field className={narrow} data-invalid><FieldLabel htmlFor="g-title">{w.field.title}</FieldLabel><Input id="g-title" aria-invalid /><FieldError role={undefined}>{w.field.wrong}</FieldError></Field>
  </Row>,
  area: () => <Field className="max-w-[620px]"><FieldLabel htmlFor="g-note">{w.note.name}</FieldLabel><Textarea id="g-note" rows={3} defaultValue={w.note.value} /></Field>,
  select: () => <Field className={narrow}><FieldLabel htmlFor="g-choice">{w.choice.name}</FieldLabel><Select defaultValue="1"><SelectTrigger id="g-choice"><SelectValue /></SelectTrigger><SelectContent>{w.choice.list.map((t, i) => <SelectItem key={i} value={String(i)}>{t}</SelectItem>)}</SelectContent></Select></Field>,
  checks: () => <div>{w.ticks.map((t, i) => <Tick key={t} words={t} on={!i} />)}</div>,
  radios: () => <RadioGroup defaultValue="0">{w.when.map((t, i) => <Beside key={t} words={t}>{(id) => <RadioGroupItem id={id} value={String(i)} />}</Beside>)}</RadioGroup>,
  switches: () => <Row>{w.switches.map((t, i) => <OnOff key={t} words={t} on={!i} />)}</Row>,
  drops: () => <Upload title={w.file.title} note={w.file.note} className="max-w-[620px]" />,
  navs: () => <TopBar brand={w.brand} home="" at="0" links={w.links.map((name, i) => ({ to: String(i), name }))} className="px-0"><span>{w.people[0]}</span><Face name={w.people[0]} photo={w.faces[0]} /></TopBar>,
  sides: () => <SideMenu brand={w.brand} home="" at="0" links={w.links.map((name, i) => ({ to: String(i), name, Icon: (guide.icons?.length ? guide.icons : SIGNS)[i % (guide.icons?.length || SIGNS.length)], waiting: i === 1 ? 2 : 0 }))} className="static h-[360px] w-side rounded-card max-md:h-auto max-md:w-full"><Face name={w.people[0]} photo={w.faces[0]} /><b className="font-bold">{w.people[0]}</b></SideMenu>,
  tabs: () => <Tabs defaultValue="0"><TabsList>{w.tabs.map((t, i) => <TabsTrigger key={t} value={String(i)}>{t}</TabsTrigger>)}</TabsList></Tabs>,
  foots: () => <PageFooter brand={w.brand} picture={guide.footPicture} links={w.links.map((name, i) => ({ to: String(i), name }))} className="max-w-none px-0 pb-0 max-md:px-0 max-md:pb-0" />,
  cards: () => <CardShow w={w} />,
  tables: () => <Table><TableHeader><TableRow>{w.table.heads.map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{w.table.rows.map((t, i) => <TableRow key={t}><TableCell><span className="flex items-center gap-3"><Face name={w.people[i]} photo={w.faces[i]} /><b className="font-bold">{w.people[i]}</b></span></TableCell><TableCell>{t}</TableCell><TableCell><Badge variant={w.tags[(i + 1) % w.tags.length][1]}>{w.tags[(i + 1) % w.tags.length][0]}</Badge></TableCell></TableRow>)}</TableBody></Table>,
  tags: () => <Row>{w.tags.map(([t, kind]) => <Badge key={t} variant={kind}>{t}</Badge>)}</Row>,
  faces: () => <Row>{w.people.map((name, i) => <Face key={name} name={name} photo={w.faces[i]} />)}</Row>,
  progs: () => <Row><Progress value={(w.progress.done / w.progress.all) * 100} steps={w.progress.all} aria-label={w.progress.text} /><span>{w.progress.text}</span><Progress value={62} aria-label="62%" /></Row>,
  faqs: () => <Accordion type="single" collapsible defaultValue="0">{w.questions.map(([q, a], i) => <AccordionItem key={q} value={String(i)}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}</AccordionContent></AccordionItem>)}</Accordion>,
  empties: () => <Empty className="py-4"><EmptyHeader><EmptyMedia variant="icon"><UploadIcon /></EmptyMedia><EmptyTitle>{w.empty.title}</EmptyTitle><EmptyDescription>{w.empty.text}</EmptyDescription></EmptyHeader><EmptyContent><Button>{w.empty.button}</Button></EmptyContent></Empty>,
  tips: () => <div className="grid w-fit justify-items-center gap-2"><TipBox text={w.tip} /><Button size="icon" variant="secondary" aria-label={w.tip}><PlusIcon /></Button></div>,
  scrolls: () => <div tabIndex={0} className="grid h-40 max-w-[560px] gap-4 overflow-auto rounded-row bg-card p-5">{w.long.map((t) => <p key={t}>{t}</p>)}</div>,
  marks: () => { const words = w.text[0].split(" "); return <p className="max-w-[62ch]">{words.slice(0, 3).join(" ")} <mark className="g-mark">{words.slice(3, 7).join(" ")}</mark> {words.slice(7).join(" ")}</p> },
  rings: () => <div className="g-ring p-2"><Button variant="secondary">{w.save}</Button></div>,
})

export const CardShow = ({ w, picture }: { w: Words; picture?: React.ReactNode }) => (
  <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
    <Card className={picture ? "overflow-hidden pt-0" : ""}>{picture}<CardHeader><CardDescription>{w.card.over}</CardDescription><CardTitle>{w.card.name}</CardTitle><CardDescription>{w.card.text}</CardDescription></CardHeader></Card>
    <Card><CardHeader className="grid-cols-[auto_1fr] items-center gap-x-4"><Face name={w.people[1]} photo={w.faces[1]} /><CardTitle>{w.people[1]}</CardTitle></CardHeader><CardContent><p>{w.text[0]}</p></CardContent></Card>
  </div>
)
