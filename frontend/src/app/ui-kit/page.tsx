import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MatchCard } from "@/components/sport/match-card";
import { StandingsTable } from "@/components/sport/standings-table";
import { StatBlock, StatCompare } from "@/components/sport/stat-block";
import { TeamCrest } from "@/components/sport/team-crest";
import { DialogDemo } from "./dialog-demo";
import { demoMatches, demoStandings } from "./demo-data";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="border-b pb-2 text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="w-32 shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export default function UiKitPage() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-12 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-bold">UI Kit</h1>
        <p className="text-muted-foreground">Тема и компоненты проекта Football Stats</p>
      </header>

      <Section title="Цвета">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            ["background", "bg-background"], ["card", "bg-card"], ["muted", "bg-muted"],
            ["primary", "bg-primary"], ["accent", "bg-accent"], ["success", "bg-success"],
            ["warning", "bg-warning"], ["danger", "bg-danger"], ["border", "bg-border"],
          ].map(([name, cls]) => (
            <div key={name} className="overflow-hidden rounded-lg border">
              <div className={`h-14 ${cls}`} />
              <p className="p-2 text-xs">{name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Типографика">
        <div className="space-y-2">
          <p className="text-3xl font-bold">Заголовок H1</p>
          <p className="text-2xl font-semibold">Заголовок H2</p>
          <p className="text-lg font-semibold">Заголовок H3</p>
          <p>Основной текст страницы</p>
          <p className="text-xs text-muted-foreground">Подпись и вспомогательный текст</p>
        </div>
      </Section>

      <Section title="Button">
        {(["primary", "secondary", "outline", "ghost", "accent", "danger"] as const).map((v) => (
          <Row key={v} label={v}>
            <Button variant={v}>Обычное</Button>
            <Button variant={v} className="brightness-90">Наведение</Button>
            <Button variant={v} className="scale-[0.98] brightness-75">Нажатие</Button>
            <Button variant={v} disabled>Отключено</Button>
            <Button variant={v} loading>Загрузка</Button>
          </Row>
        ))}
        <Row label="размеры">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </Row>
      </Section>

      <Section title="Input">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Обычное" placeholder="Название команды" />
          <Input label="Наведение" placeholder="Название команды" className="border-primary/50" />
          <Input label="Фокус" placeholder="Название команды" className="ring-2 ring-ring" />
          <Input label="Отключено" placeholder="Название команды" disabled />
          <Input label="Ошибка" defaultValue="" error="Поле обязательно" />
        </div>
      </Section>

      <Section title="Select">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select>
            <SelectTrigger><SelectValue placeholder="Выберите сезон" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="2023">2023/24</SelectItem>
              <SelectItem value="2022">2022/23</SelectItem>
            </SelectContent>
          </Select>
          <Select disabled>
            <SelectTrigger><SelectValue placeholder="Отключено" /></SelectTrigger>
            <SelectContent><SelectItem value="x">x</SelectItem></SelectContent>
          </Select>
        </div>
      </Section>

      <Section title="Badge">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge variant="primary">Primary</Badge>
          <Badge variant="success">Успех</Badge>
          <Badge variant="warning">Предупреждение</Badge>
          <Badge variant="danger">Ошибка</Badge>
          <Badge variant="live">LIVE 67′</Badge>
        </div>
      </Section>

      <Section title="Card и загрузка (Skeleton)">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="p-4">Обычная карточка</Card>
          <Card className="p-4 shadow-pop">Карточка при наведении</Card>
          <Card className="space-y-3 p-4">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-10 w-full" />
          </Card>
        </div>
      </Section>

      <Section title="Modal">
        <DialogDemo />
      </Section>

      <Section title="Спортивные компоненты">
        <div className="flex gap-4">
          <TeamCrest team={demoMatches[0].homeTeam} size="sm" />
          <TeamCrest team={demoMatches[0].homeTeam} size="md" />
          <TeamCrest team={demoMatches[0].homeTeam} size="lg" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {demoMatches.map((m) => <MatchCard key={m.id} match={m} />)}
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatBlock label="Матчей" value={380} />
          <StatBlock label="Голов" value={1024} hint="2.69 за матч" />
          <StatBlock label="Жёлтых" value={1180} />
          <StatBlock label="Красных" value={42} />
        </div>
        <div className="max-w-md space-y-3">
          <StatCompare label="Владение, %" home={58} away={42} />
          <StatCompare label="Удары" home={14} away={9} />
        </div>
        <StandingsTable rows={demoStandings} />
      </Section>
    </main>
  );
}