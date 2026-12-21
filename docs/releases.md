# Release notes

## v0.5.9

Same 23 workflows plus guided setup. The number skips ahead to match the
Claude directory edition, which used v0.5.4 through v0.5.8 for directory-only
patches.

- Every skill carries a warning not to paste or upload health records, Social
  Security numbers, card numbers or passwords. A skill gives it when it asks
  for material; law-firm-setup gives it in its first reply.
- Eight descriptions now name law firm work: email, evaluate-team, fix,
  learn-from-the-best, ship-or-kill, todoist, verify and weekend. The aim is to
  keep them from starting on general requests; that isn't tested on every
  host. Fix opens with "For law firm operations only,
  never for software code."
- Fix reproduces or re-runs an office tool or automation only where a run
  cannot send a message, charge anyone or change a live record. Otherwise it
  reads the last run and logs and reports the repair as unconfirmed.
- The setup and build skills are named law-firm-setup and law-firm-build. This
  release includes law-firm-setup.zip and law-firm-build.zip. The old setup.zip
  and build.zip stay on v0.5.3.
- Evaluate-team reports role totals with no person's name, or notes on one
  piece of work.

Get the full edition at v0.5.9 or the script-free Claude directory source at
v0.5.9-claude. Both manifests identify version 0.5.9.

## v0.5.3

Same 23 workflows plus guided setup. The site redesign publishes
lawfirmskills.com from the skills (PR #6). Listing fixes (PR #7) point the
plugin homepage, website, support, privacy, and terms URLs at
lawfirmskills.com, keep the disclosure in the long description, include the
root README in the plugin zip, add the under-18 privacy line, fix the icon,
add listing screenshots, use provider-neutral verify wording, and record the
Grok Build compatibility note. Skill license files match the root MIT license.
Get the full edition at v0.5.3 or the script-free Claude directory source at
v0.5.3-claude. Both manifests identify version 0.5.3.

## v0.5.0

Adds ship-or-kill, fix, weekend and learn-from-the-best. Includes 23 workflows
plus guided setup. Get the full edition at v0.5.0 or the script-free Claude
directory source at v0.5.0-claude. Both manifests identify version 0.5.0.

## v0.4.0

Adds handoff and updates morning, email and watch. Includes 19 workflows plus setup.
The full package is tagged v0.4.0. The script-free Claude directory source
is tagged v0.4.0-claude with the same manifest version.


## v0.3.2

Claude directory edition, on its own tag. Adds a `.txt` extension to the watch
skill's upstream license file, because the directory's file-type policy blocked
v0.3.1 on it. The license text is unchanged.

## v0.3.1

Claude directory edition, on its own tag and not merged into this branch. The
directory accepts only Markdown, text, JSON, YAML, and image files from publishers
it has not verified, so v0.3.1 removes the calculators, website sources, SVG icon,
and release tools. Profit-plan and scale-plan show their arithmetic in the open
there. This branch keeps the full v0.3.0 package.

## v0.3.0

18 workflows plus guided setup, by Sam Mollaei under MIT.

- Add meeting-prep: a short pre-call brief with current commitments, verified
  numbers, and decisions to obtain. Connected systems stay read-only.
- Add verify: explicit claims, primary evidence, an approved packet for a fresh
  independent review, and passed/blocked/unverified/unavailable outcomes. No
  automatic CLI launcher or repository access is bundled.
- Morning: classify tasks and messages, verify stale premises before escalation,
  and preserve outstanding commitments when resolving conversations.
- Meeting: compare the prep brief with the actual decisions; bind approvals to
  action IDs, source revisions, recipients, and channels; reconcile receipts.
- Email: preserve literal amounts and dates, and protect newer drafts against
  replacement with stale approved text.
- Evaluate-team: align windows and peer coverage, count work by completion,
  and publish the exact reviewed artifact.
- Watch: distinguish local transcription from cloud analysis, require approved
  processing destinations, and verify material transcript details.
- Update package metadata, installation guidance, privacy disclosure, and the
  public catalog. Add nine fictional regression cases.

Installation and connected-source behavior are separate: users must supply
permitted material or configure their own authorized tools. See
[compatibility](compatibility.md) for actual test evidence and limits.

## v0.2.1

Added Claude directory metadata to the 16-workflow collection plus setup.
Historical host checks remain dated in the compatibility document.
