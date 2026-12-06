import { useEffect, useState } from "react";

import { api } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Board } from "@/types";

export function BoardsStep() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [token, setToken] = useState("");
  const [source, setSource] = useState<"greenhouse" | "lever">("greenhouse");
  const [busy, setBusy] = useState(false);

  const load = () => api.get<Board[]>("/settings/boards").then(setBoards);
  useEffect(() => {
    load();
  }, []);

  async function add() {
    if (!token.trim()) return;
    setBusy(true);
    try {
      await api.post("/settings/boards", { source, token });
      setToken("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
        <p>
          Companies like Stripe do not build their own careers page — they rent one from{" "}
          <strong>Greenhouse</strong> or <strong>Lever</strong>. Each company gets a nickname in the
          address:
        </p>
        <pre className="mt-3 rounded bg-muted/50 p-3 text-xs">
          {`job-boards.greenhouse.io/stripe   →  stripe
jobs.lever.co/spotify             →  spotify`}
        </pre>
        <p className="mt-3">
          That nickname is all JobJarvis needs — no account, no key. Every morning it asks each
          board what it has.
        </p>
        <p className="mt-3 text-muted-foreground">
          Neither company publishes a list of who rents from them, so this list is yours to build.
          Open a company&rsquo;s careers page; if the address contains <code>greenhouse.io</code> or{" "}
          <code>lever.co</code>, the last part is the nickname. A wrong nickname shows up as an
          error here rather than failing silently.
        </p>
      </div>

      <div className="flex gap-2">
        <Select value={source} onValueChange={(next) => setSource(next as typeof source)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="greenhouse">greenhouse</SelectItem>
            <SelectItem value="lever">lever</SelectItem>
          </SelectContent>
        </Select>
        <Input
          placeholder="Company nickname, e.g. stripe"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          onBlur={() => token.trim() && add()}
          onKeyDown={(event) => event.key === "Enter" && add()}
        />
        <Button type="button" variant="outline" onClick={add} disabled={busy || !token.trim()}>
          Add
        </Button>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {boards.length} board{boards.length === 1 ? "" : "s"} ready
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {boards.map((board) => (
            <li key={board.id}>
              <Badge variant="secondary">
                {board.source}/{board.token}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          A few well-known boards are already here so you can start straight away. Add or remove any
          of them later in Settings.
        </p>
      </div>
    </div>
  );
}
