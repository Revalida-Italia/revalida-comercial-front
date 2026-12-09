import { useState } from "react";
import {
  BadgeCheck,
  BarChart3,
  CalendarRange,
  CreditCard,
  Filter,
  Layers,
  LayoutDashboard,
  ListChecks,
  Newspaper,
  Pencil,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hasRole } from "@/lib/session";
import { dismissRelease, isReleaseDismissed, releaseNotes } from "./releaseNotes";

const ITEM_ICONS: Record<string, LucideIcon> = {
  "unified-dashboard": LayoutDashboard,
  "period-filter": CalendarRange,
  "monthly-history": BarChart3,
  "commission-pay": BadgeCheck,
  "payment-count": ListChecks,
  "optional-phone": Phone,
  appmax: CreditCard,
  "sale-edit": Pencil,
  "asaas-duplicates": Filter,
  "visible-modules": Layers,
};

const ReleaseNotesPrompt = () => {
  const isAdmin = hasRole("ADMIN");
  const [open, setOpen] = useState(() => isAdmin && !isReleaseDismissed(releaseNotes.versionId));

  if (!isAdmin) return null;

  const dismissForGood = () => {
    dismissRelease(releaseNotes.versionId);
    setOpen(false);
  };

  return (
    <>
      <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground" onClick={() => setOpen(true)}>
        <Newspaper className="h-3.5 w-3.5" />
        Novidades
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85vh] max-w-xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 space-y-1.5 px-6 pb-3 pr-12 pt-6">
            <DialogTitle>{releaseNotes.title}</DialogTitle>
            <DialogDescription>{releaseNotes.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-2">
            {releaseNotes.sections.map((section) => (
              <section key={section.id} className="space-y-3">
                <h3 className="text-sm font-semibold text-[#0c3559]">{section.title}</h3>
                <ul className="space-y-3">
                  {section.items.map((item) => {
                    const Icon = ITEM_ICONS[item.id] ?? Newspaper;
                    return (
                      <li key={item.id} className="flex gap-3">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#1a6ea8]" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-sm text-muted-foreground">{item.description}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <DialogFooter className="shrink-0 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Fechar
            </Button>
            <Button type="button" onClick={dismissForGood}>
              Não exibir novamente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ReleaseNotesPrompt;
