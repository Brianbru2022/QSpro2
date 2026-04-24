import React from 'react';
import { Clock, History, RotateCcw, Save, Sparkles, X } from 'lucide-react';
import type { Project } from '../../types';
import { useHelpContext } from '../../hooks/useHelpContext';
import { useAppContextOptional } from '../../contexts/AppContext';
import { HelpButton } from '../Help/HelpButton';

interface VersionHistoryModalProps {
  isOpen: boolean;
  currentProject?: Project | null;
  onCreateSnapshot?: () => void;
  onRestoreSnapshot?: (snapshotId: string) => void;
  onClose: () => void;
}

const VERSIONS = [
  {
    version: '0.1.6',
    date: '2026-04-07',
    label: 'Pre-Beta',
    notes: [
      'Project settings are now condensed into tighter tabs so workspace options, bill styling, project rules, and recovery controls are easier to reach without long scrolling.',
      'Bill styling now supports real per-line controls for general headings, major headings, sub headings, comments, provisional sums, and PC sums.',
      'Users can now set font family, text size, font colour, background colour, bold, underline, italic, and uppercase options for each bill line family.',
      'The live bill workspace now applies those custom line styles directly, while still preserving stronger highlights for active and selected rows.',
      'Older heading and comment display presets are now folded into the new bill style system so existing projects keep sensible defaults.',
    ],
  },
  {
    version: '0.1.5',
    date: '2026-04-07',
    label: 'Pre-Beta',
    notes: [
      'Bill row dragging now tracks the row under the pointer while you drag, with visible source-row tinting and before-or-after drop indicators.',
      'The help system now opens as a compact dialog and separates How do I, screen guide, and walkthrough modes for clearer task-based guidance.',
      'Walkthrough launches now close the main help dialog first and use stronger anchors around bill controls like add, trade allocation, quick jump, and zoom.',
      'Popup and side-panel help contexts were expanded so guidance follows the active screen or dialog more closely.',
      'Branding was simplified so the left rail is navigation-only and the title bar uses a lighter Desktop-plus-glyph treatment.',
      'The old standalone QS Pro rail tile and larger title-bar text stack were removed to give the shell a cleaner, less crowded look.',
    ],
  },
  {
    version: '0.1.4',
    date: '2026-04-06',
    label: 'Pre-Beta',
    notes: [
      'Bill line actions now collapse into a compact overflow menu for priced items, headings, comments, provisional sums, and PC sums.',
      'Quick add now supports quantity, unit, rate, explicit insertion targets, and a restore of numeric sequence creation directly inside the modal.',
      'Selected bill lines can now be imported from other bills into a chosen bill, section, or page location without moving the source content.',
      'Unit values are normalized to lowercase across the live workspace, editors, and exports for more consistent schedules.',
      'Breakdown-style Excel exports now include page totals as well as section totals and bill totals.',
      'Line movement continues to reindex bill references after each move so numbering follows the visible order.',
      'Editor and inspector text-entry surfaces were tightened so standard typing and multiline description editing stay consistent.',
    ],
  },
  {
    version: '0.1.3',
    date: '2026-03-27',
    label: 'Pre-Beta',
    notes: [
      'Bill rows now expose edit and delete actions for headings, comments, and non-priced lines, not just priced items.',
      'Inspector now identifies the selected line type clearly, including heading and comment rows.',
      'Project settings now include manual display presets for heading lines and comment lines in the live bill workspace.',
      'Project workbook export now opens with the summary sheet first, followed by one worksheet per bill.',
      'Bill creation actions were consolidated with a unified top-toolbar add menu for bill, section, and page actions.',
      'Bill quick add placement was tightened again around selected items, with explicit before or after placement against the checked line.',
      'Bill row drag-and-drop was reinforced so line reordering behaves more reliably inside the current bill, section, or page list.',
    ],
  },
  {
    version: '0.1.2',
    date: '2026-03-27',
    label: 'Pre-Beta',
    notes: [
      'Quick add was rebuilt into a cleaner bill-entry modal with description, rate, trade, and location only, plus Save and add another for faster line entry.',
      'Quick add location now supports exact insertion points, including before the first item, after the last item, and between existing bill lines.',
      'When a single item is ticked before quick add, the modal now offers an explicit Before or After placement against that selected item.',
      'Bill rows can now be dragged into a new order within the current bill, section, or page list using the row grip handle.',
      'Dragged item moves now trigger bill reference reindexing so numbering updates to match the new order.',
      'The bill top toolbar was condensed for smaller screens with icon popovers for quick jump and zoom controls, plus a live Bill > Section > Page location breadcrumb.',
      'New item creation now returns to the controlled add-item modal instead of dropping users into the inspector for unsaved draft lines.',
    ],
  },
  {
    version: '0.1.1',
    date: '2026-03-26',
    label: 'Pre-Beta',
    notes: [
      'Bill workspace zoom was reworked so zooming out densifies the bill table inside a fixed frame instead of shrinking the whole workspace.',
      'Focus mode now hides extra section and page guidance strips to maximise live bill space.',
      'Added top-toolbar bulk trade assignment with Bill, Section, and Page tabs for applying trade packages across larger scopes.',
      'Page-level trade assignment wording was clarified so it is obvious when a trade applies to every priced item on a page.',
      'App preferences now include built-in spell check with UK English as the default language, wired into the main editing surfaces.',
      'Add item dropdowns now reposition upward when space is tight, keeping menus on screen near the bottom of the workspace.',
      'Top release badge is now clickable and opens version history directly.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-03-19',
    label: 'Pre-beta',
    notes: [
      'AI product page: avoids duplicate items by rewriting existing matches in place and only appending genuinely new items in bill and library sections.',
      'AI prompt updated to prefer refining or merging existing headings and items before creating new ones.',
      'Trades window: added blank tender Excel export with bill and section structure, reference, description, unit, and quantity prefilled for pricing.',
      'Trades window: added per-contractor workbook export with one blank pricing sheet per contractor for tender issue.',
    ],
  },
  {
    version: '1.05',
    date: '2026-02-26',
    notes: [
      'Item editor modal refreshed with calmer styling, lighter shadow, and a unified accent language.',
      'Tabs and labels switched to sentence case with improved control alignment.',
      'Dimensions and market tabs now use more consistent typography and spacing.',
    ],
  },
  {
    version: '1.04',
    date: '2026-02-26',
    notes: [
      'Bill view gained clearer table hierarchy with subtler row treatment and lighter borders.',
      'Section toolbar tightened into a more compact grouped action row.',
      'Selection bar now shows quick totals with slimmer, clearer status pills.',
    ],
  },
  {
    version: '1.03',
    date: '2026-02-26',
    notes: [
      'App shell was reworked into a clearer desktop chrome with project selector in the header.',
      'Main workspace now uses a three-pane layout with bill table and right-hand inspector.',
      'Bill item clicks now open the inspector for quick edits while full editor access remains available for deeper changes.',
    ],
  },
  {
    version: '1.02',
    date: '2026-02-26',
    notes: [
      'Introduced a more consistent visual system across the main workspace.',
      'Refined shell spacing, typography, and hierarchy for a calmer professional tone.',
      'Polished the bill view and project list for a denser, more modern desktop feel.',
    ],
  },
  {
    version: '1.01',
    date: '2026-02-26',
    notes: [
      'Added the in-app version badge and version history modal.',
      'Converted the app to run as a native Tauri shell with client-side PDF export.',
      'Prepared the codebase for the modern UI refresh.',
    ],
  },
  {
    version: '0.0.0',
    date: 'Initial',
    notes: ['Initial AI Studio export of QS Pro: Bill of Quantities Generator.'],
  },
];

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  isOpen,
  currentProject,
  onCreateSnapshot,
  onRestoreSnapshot,
  onClose,
}) => {
  const app = useAppContextOptional();
  useHelpContext('VERSION_HISTORY', isOpen);
  if (!isOpen) return null;

  const snapshots = currentProject?.snapshots || [];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-md dark:bg-black/60">
      <div data-help-id="help-version-history" className="workspace-shell flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden">
        <div className="border-b border-slate-200/80 bg-white/92 px-6 py-5 dark:border-slate-700/80 dark:bg-surface-900/95">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="workspace-chip mb-3">
                <History className="h-3.5 w-3.5" />
                Restore points and releases
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Version history</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">
                Create manual restore points for the active project, or review release notes across the app.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <HelpButton compact onClick={() => app?.openHelp('VERSION_HISTORY')} />
              <button onClick={onClose} className="workspace-secondary-btn px-3 py-2 text-xs" aria-label="Close version history">
                <X className="h-4 w-4" />
                Close
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-white/88 px-6 py-6 dark:bg-surface-900/92">
          <div className="space-y-6">
            <div className="workspace-sidebar p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-app bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                      <Save className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Restore points</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {currentProject ? `Manual snapshots for ${currentProject.name}` : 'No active project selected'}
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                    Create a restore point before major edits, imports, or rate writeback. Restoring will also save your current state first, so you can undo the rollback if needed.
                  </p>
                </div>
                {currentProject && onCreateSnapshot && (
                  <button type="button" onClick={onCreateSnapshot} className="workspace-primary-btn px-4 py-2.5 text-sm">
                    <Save className="h-4 w-4" />
                    Create restore point
                  </button>
                )}
              </div>

              {snapshots.length === 0 ? (
                <div className="workspace-empty mt-5 text-sm text-slate-500 dark:text-slate-400">
                  No restore points yet. Create one before major changes if you want a manual rollback point.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {snapshots.map((snapshot) => (
                    <div key={snapshot.id} className="rounded-app border border-slate-200/80 bg-white/90 p-4 dark:border-slate-700 dark:bg-surface-900/90">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{snapshot.label}</div>
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {new Date(snapshot.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                          </div>
                          {snapshot.summary && (
                            <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{snapshot.summary}</p>
                          )}
                        </div>
                        {onRestoreSnapshot && (
                          <button
                            type="button"
                            onClick={() => onRestoreSnapshot(snapshot.id)}
                            className="workspace-secondary-btn px-4 py-2 text-xs"
                          >
                            <RotateCcw className="h-4 w-4" />
                            Restore
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!VERSIONS.length ? (
              <div className="workspace-empty text-sm text-slate-500 dark:text-slate-400">No release notes available.</div>
            ) : (
              <div className="space-y-4">
                {VERSIONS.map((entry, index) => (
                  <div key={entry.version} className="workspace-sidebar p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="flex h-9 w-9 items-center justify-center rounded-app bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                            {index === 0 ? <Sparkles className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              v{entry.version}{entry.label ? ` - ${entry.label}` : ''}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{entry.date}</div>
                          </div>
                        </div>
                      </div>
                      {index === 0 && (
                        <div className="workspace-chip border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-800 dark:bg-primary-900/30 dark:text-primary-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Pre-beta
                        </div>
                      )}
                    </div>

                    <ul className="mt-5 space-y-3">
                      {entry.notes.map(note => (
                        <li key={note} className="flex items-start gap-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                          <span className="mt-2 h-2 w-2 rounded-full bg-primary-500 dark:bg-primary-400" />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
