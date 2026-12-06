// Fork addition: subagents and delegated tasks drawn as indented rows under
// their parent's sidebar row, the way Claude desktop nests child sessions.
import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { T } from "gt-react";
import { CornerDownRightIcon } from "lucide-react";
import { memo } from "react";
import { cn } from "~/lib/utils";

const MAX_DEPTH = 4;

export const SidebarChildThreads = memo(function SidebarChildThreads(props: {
  parentKey: string;
  childrenByParent: ReadonlyMap<string, readonly EnvironmentThreadShell[]>;
  routeThreadKey: string | null;
  onActivate: (ref: ScopedThreadRef) => void;
  depth?: number;
}) {
  const depth = props.depth ?? 1;
  const children = props.childrenByParent.get(props.parentKey);
  if (children === undefined || children.length === 0 || depth > MAX_DEPTH) return null;
  return (
    <>
      {children.map((child) => {
        const ref = scopeThreadRef(child.environmentId, child.id);
        const key = scopedThreadKey(ref);
        const active = props.routeThreadKey === key;
        const waiting = child.hasPendingApprovals || child.hasPendingUserInput;
        const live = isThreadWorking(child);
        const failed = !live && child.latestRun?.status === "failed";
        return (
          <div key={key} data-sidebar-child-thread={key}>
            <button
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => props.onActivate(ref)}
              style={{ paddingLeft: `${1.75 + depth * 1}rem` }}
              className={cn(
                "flex h-6 w-full min-w-0 items-center gap-1.5 rounded-md pr-2 text-left text-xs",
                "text-muted-foreground/80 outline-none hover:bg-accent/60 hover:text-foreground",
                "focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset",
                active && "bg-accent text-foreground",
              )}
            >
              <CornerDownRightIcon aria-hidden className="size-3 shrink-0 opacity-50" />
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  waiting
                    ? "bg-warning"
                    : live
                      ? "animate-pulse bg-info"
                      : failed
                        ? "bg-destructive"
                        : "bg-muted-foreground/30",
                )}
              />
              <span className="min-w-0 flex-1 truncate">{child.title || <T>Untitled task</T>}</span>
            </button>
            <SidebarChildThreads
              parentKey={key}
              childrenByParent={props.childrenByParent}
              routeThreadKey={props.routeThreadKey}
              onActivate={props.onActivate}
              depth={depth + 1}
            />
          </div>
        );
      })}
    </>
  );
});
