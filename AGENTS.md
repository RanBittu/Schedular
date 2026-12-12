# Scheduler repository instructions

- Review and update the in-app User Guide in `src/components/layout/UserGuideView.tsx` in the same change as any update to user-facing features, fixes, navigation, settings or workflows. Keep the instructions accurate for each workspace and for mobile. For internal-only changes, check whether the guide needs an update.
- Keep the App Changes Log driven by GitHub commits through `src/services/githubCommits.ts`. Write commit subjects that describe the change so they read clearly in the app.
- Keep changes local. Deploy, publish or push to production only when the user explicitly authorizes it.
- Do not add a dedicated “All Subjects” button to any Scheduler page. Use a clear-filter action or a neutral dropdown option when users need to clear the subject filter.
