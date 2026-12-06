import { Plus, Trash2 } from "lucide-react";

import { ResumePdfUpload } from "@/components/resume-pdf-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EMPTY_RESUME } from "@/lib/resume-schema";
import type { ExtractedResume, ResumeDocument } from "@/types";

export function OnboardingResumeStep({
  value,
  onChange,
  onExtracted,
}: {
  value: ResumeDocument | null;
  onChange: (next: ResumeDocument | null) => void;
  onExtracted: (result: ExtractedResume, filename: string) => void;
}) {
  const doc = value ?? EMPTY_RESUME;

  function update(patch: Partial<ResumeDocument>) {
    onChange({ ...doc, ...patch });
  }

  function updateBasics(field: keyof ResumeDocument["basics"], next: string) {
    update({ basics: { ...doc.basics, [field]: next } });
  }

  return (
    <div className="space-y-5">
      <ResumePdfUpload
        onExtracted={onExtracted}
        label="Extract from PDF resume"
        hint="Upload a PDF resume to populate the master resume below. You can still edit every field."
      />

      {value && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["name", "Full name"],
                ["headline", "Headline, e.g. Backend Engineer"],
                ["email", "Email"],
                ["phone", "Phone"],
                ["location", "Location"],
              ] as const
            ).map(([field, placeholder]) => (
              <div key={field} className="space-y-1">
                <Label className="capitalize">{field}</Label>
                <Input
                  placeholder={placeholder}
                  value={doc.basics[field]}
                  onChange={(event) => updateBasics(field, event.target.value)}
                />
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <Label>Summary</Label>
            <Textarea
              className="min-h-20"
              placeholder="Two or three lines on what you do."
              value={doc.summary}
              onChange={(event) => update({ summary: event.target.value })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Experience ({doc.experience.length})</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  update({
                    experience: [
                      ...doc.experience,
                      {
                        id: `entry-${doc.experience.length + 1}`,
                        organisation: "",
                        role: "",
                        location: "",
                        start: "",
                        end: null,
                        bullets: [],
                        tags: [],
                      },
                    ],
                  })
                }
              >
                <Plus /> Add role
              </Button>
            </div>
            {doc.experience.map((item, index) => (
              <div key={item.id || index} className="space-y-2 rounded-lg border border-border p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Role"
                    value={item.role}
                    onChange={(event) => {
                      const next = [...doc.experience];
                      next[index] = { ...item, role: event.target.value };
                      update({ experience: next });
                    }}
                  />
                  <Input
                    placeholder="Organisation"
                    value={item.organisation}
                    onChange={(event) => {
                      const next = [...doc.experience];
                      next[index] = {
                        ...item,
                        organisation: event.target.value,
                      };
                      update({ experience: next });
                    }}
                  />
                  <Input
                    placeholder="Start, e.g. 2023-01"
                    value={item.start}
                    onChange={(event) => {
                      const next = [...doc.experience];
                      next[index] = { ...item, start: event.target.value };
                      update({ experience: next });
                    }}
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="End (blank for present)"
                      value={item.end ?? ""}
                      onChange={(event) => {
                        const next = [...doc.experience];
                        next[index] = {
                          ...item,
                          end: event.target.value || null,
                        };
                        update({ experience: next });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove role"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        update({
                          experience: doc.experience.filter((_, i) => i !== index),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <Textarea
                  className="min-h-16"
                  placeholder="One achievement per line"
                  value={item.bullets.join("\n")}
                  onChange={(event) => {
                    const next = [...doc.experience];
                    next[index] = {
                      ...item,
                      bullets: event.target.value.split("\n"),
                    };
                    update({ experience: next });
                  }}
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Skills ({doc.skills.length})</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => update({ skills: [...doc.skills, { group: "", skills: [] }] })}
              >
                <Plus /> Add group
              </Button>
            </div>
            {doc.skills.map((group, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  className="w-40"
                  placeholder="Group"
                  value={group.group}
                  onChange={(event) => {
                    const next = [...doc.skills];
                    next[index] = { ...group, group: event.target.value };
                    update({ skills: next });
                  }}
                />
                <Input
                  placeholder="Comma separated skills"
                  value={group.skills.join(", ")}
                  onChange={(event) => {
                    const next = [...doc.skills];
                    next[index] = {
                      ...group,
                      skills: event.target.value.split(",").map((part) => part.trim()),
                    };
                    update({ skills: next });
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove skill group"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => update({ skills: doc.skills.filter((_, i) => i !== index) })}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
