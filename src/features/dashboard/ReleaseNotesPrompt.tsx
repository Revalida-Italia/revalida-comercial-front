import { useState } from "react";
import {
  BarChart3,
  CalendarCheck,
  CalendarRange,
  LayoutDashboard,
  Newspaper,
  Pencil,
  Phone,
  Wallet,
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
  commissions: Wallet,
  "sale-edit": Pencil,
  "payment-date": CalendarCheck,
  "optional-phone": Phone,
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
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{releaseNotes.title}</DialogTitle>
            <DialogDescription>{releaseNotes.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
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
          <DialogFooter>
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
