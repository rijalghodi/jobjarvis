import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useCreatePersonaAnswer, usePersonaAnswers } from "@/api/answers";
import { FormField, FormSection } from "@/components/form-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { answerSchema, type AnswerForm } from "@/lib/persona-schema";

export function PersonaAnswersPanel({ personaId }: { personaId: number }) {
  const { data: answers = [] } = usePersonaAnswers(personaId);
  const createAnswer = useCreatePersonaAnswer();

  const form = useForm<AnswerForm>({
    resolver: zodResolver(answerSchema),
    defaultValues: { question: "", answer: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    await createAnswer.mutateAsync({ id: personaId, data: values });
    form.reset({ question: "", answer: "" });
    toast.success("Answer saved.");
  });

  const { register, formState } = form;

  return (
    <div className="space-y-4">
      <form onSubmit={submit}>
        <FormSection
          title="Answer bank"
          hint="Postings ask the same things over and over. Answer once; it is reused forever."
        >
          <div className="space-y-3">
            <FormField label="Question" error={formState.errors.question?.message}>
              <Input
                placeholder="e.g. Do you require visa sponsorship?"
                {...register("question")}
              />
            </FormField>
            <FormField label="Answer">
              <Textarea
                className="min-h-20"
                placeholder="e.g. No — I hold permanent residency."
                {...register("answer")}
              />
            </FormField>
            <Button type="submit" disabled={createAnswer.isPending}>
              <Plus /> Save answer
            </Button>
          </div>
        </FormSection>
      </form>

      {answers.length > 0 && (
        <FormSection title={`${answers.length} saved`}>
          <ul className="divide-y divide-border">
            {answers.map((item) => (
              <li key={item.id} className="py-2 text-sm">
                <p className="font-medium">{item.question}</p>
                <p className="text-muted-foreground">{item.answer}</p>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
    </div>
  );
}
