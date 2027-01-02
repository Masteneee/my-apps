"use client";
// "Sauvegarde" on /compte: download everything as one file, and add a file back.
// The rules (what's in the file, how it's checked) are in lib/study/backup.ts.

import { useState } from "react";
import { getStudyStore } from "@/lib/study";
import { countBackup, makeBackup, MAX_BACKUP_BYTES, parseBackup, type Backup } from "@/lib/study/backup";
import { localDate } from "@/lib/study/sm2";
import { downloadText } from "./download";
import { buttonPrimary, buttonSecondary, card, label } from "./ui";
import { focusSoon, useAnnounce } from "./useAnnounce";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const describe = (b: Backup) => `${countBackup(b).courses} cours, ${plural(countBackup(b).cards, "carte")}`;

export function BackupCard({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // A file that was read and checked, waiting for "Ajouter".
  const [found, setFound] = useState<{ backup: Backup; skipped: number } | null>(null);
  const { announce, region } = useAnnounce();

  const say = (text: string) => {
    setMessage(text);
    announce(text);
  };

  /** Runs one action at a time, and shows its error if it fails. */
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      const backup = await makeBackup(getStudyStore(userId));
      downloadText(`revise-${localDate(new Date().toISOString())}.json`, JSON.stringify(backup), "application/json");
      say(`Fichier créé : ${describe(backup)}.`);
    });

  const read = (file: File | undefined) =>
    run(async () => {
      setFound(null);
      if (!file) return;
      if (file.size > MAX_BACKUP_BYTES) throw new Error("Fichier trop gros (20 Mo maximum).");
      const result = parseBackup(await file.text());
      if (!result.ok) throw new Error(result.error);
      setFound({ backup: result.value, skipped: result.skipped });
      announce(`Dans ce fichier : ${describe(result.value)}.`);
    });

  const add = () =>
    run(async () => {
      if (!found) return;
      await getStudyStore(userId).restoreBackup(found.backup);
      setFound(null);
      say(`C'est ajouté : ${describe(found.backup)}.`);
      focusSoon("backup-done"); // "Ajouter" is gone
    });

  return (
    <section className={`${card} space-y-3`} aria-labelledby="backup-title">
      {region}
      <h2 id="backup-title" className="font-semibold">Sauvegarde</h2>
      <button type="button" className={buttonSecondary} disabled={busy} onClick={save}>Télécharger mes cours</button>
      <label className={label}>
        Ramener une sauvegarde
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          className="mt-1 block min-h-11 w-full text-sm"
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = ""; // so choosing the same file again still works
          }}
        />
      </label>
      {found && (
        <div className="space-y-3">
          <p className="text-sm">
            Dans ce fichier : {describe(found.backup)}.
            {found.skipped > 0 && ` ${plural(found.skipped, "élément")} illisible${found.skipped > 1 ? "s" : ""}, laissé${found.skipped > 1 ? "s" : ""} de côté.`}
            <span className="block text-muted">Ça s&apos;ajoute à tes cours, rien n&apos;est remplacé.</span>
          </p>
          <button type="button" className={buttonPrimary} disabled={busy} onClick={add}>Ajouter</button>
        </div>
      )}
      {message && <p id="backup-done" tabIndex={-1} className="text-sm text-muted">{message}</p>}
    </section>
  );
}
