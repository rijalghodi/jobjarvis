# TODO

## 🔥 Phase 1: MVP Local

- [x] Setup project
- [x] Setup backend python
- [x] Setup frontend ts
- [x] Create custom component: Combobox. Use it in tag input
- [x] remove label in not first skills
- [x] Move Salary Floor to Screening Section
- [x] Add component Collapsible and put the Description must mention and Never Show in advanced criteria
- [x] Move choice-group.tsx into "/ui" folder. It must be renamed into "choice-input.tsx" and it only contain single component with props multiple=boolean. It can also be adjust

- [x] Remove name field in personas, instead use role_keys as a identifier (but dont add UNIQUE key)
- [x] Remove input Resume template input field in db.
- [x] Add field: remote_enabled, onsite_enabled, location_remote, location_onsite. In form, add different swith for onsite and remote, if active, show location
- [ ] Remove history resume
- [ ] Adjust Onboarding Step
      In onboarding step, divide into steps:
      Job Preference, Resume, Screening, and Auto Mode (but make the wording smooth). Per step is not a single question anymore. It can be much.
      Upload CV/Resume only exist in Resume section, not in the first
