import { Check, Circle, Loader2 } from 'lucide-react';

interface TimelineStep {
  label: string;
  description?: string;
  time?: string;
}

interface TimelineProps {
  steps: TimelineStep[];
  currentStep: number;
}

export function Timeline({ steps, currentStep }: TimelineProps) {
  return (
    <div className="space-y-0">
      {steps.map((step, i) => {
        const isComplete = i < currentStep;
        const isCurrent = i === currentStep;
        const isPending = i > currentStep;

        return (
          <div key={step.label} className="flex gap-4">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-500
                  ${isComplete ? 'bg-success text-success-foreground' : isCurrent ? 'bg-primary text-primary-foreground animate-pulse' : 'bg-muted text-muted-foreground'}
                `}
              >
                {isComplete ? <Check className="h-4 w-4" /> : isCurrent ? <Loader2 className="h-4 w-4 animate-spin" /> : <Circle className="h-4 w-4" />}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-0.5 h-12 transition-colors duration-500 ${isComplete ? 'bg-success' : 'bg-border'}`} />
              )}
            </div>
            <div className="pb-12 last:pb-0">
              <p className={`text-sm font-medium ${isPending ? 'text-muted-foreground' : 'text-foreground'}`}>{step.label}</p>
              {step.description && <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>}
              {step.time && <p className="text-xs text-muted-foreground mt-0.5">{step.time}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
