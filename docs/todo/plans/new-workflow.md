i need you to set up a new skill called build-in-worktree. it should create a new worktree for the specified change and build the feature, then take screenshot evidence of the feature and put it in docs/evidence/{feature}/. this pattern should be git ignored. this skill should also be able to spin up a mock/ephemeral database/file storage so that it can have full autonomy to test whatever  it needs to without disrupting the dev db. 

the demo in todo/plans/live-session has a lot of compatible audio file layers that could be used to seed the environments

### Make testing part of the workflow, not an optional step
I'd make the skill responsible for verifying its own work.

For every feature:
- Run relevant unit tests.
- Run relevant integration tests.
- Run Playwright tests for affected user-facing functionality.
- Run linting and type checking.
- Verify database migrations work against a clean database.
- Verify the application actually starts.
- Fix failures caused by its changes before declaring completion.
Importantly, don't let the agent generate meaningless tests just to get a green checkmark. Tests should verify actual behavior and acceptance criteria.


### Add automatic cleanup
This is easy to overlook.

When the agent finishes, it should be able to:
- Stop its application server.
- Stop its ephemeral database.
- Remove temporary files.
- Preserve screenshot evidence.
- Report the worktree location.
- Leave the worktree available for review.
I would NOT automatically delete the worktree after completion. You want to inspect the implementation before merging it.


### Have Cursor build:
- Skill: build-in-worktree — tells the coding agent what to do and in what order.
- Scripts: Deterministic operations for creating worktrees, provisioning databases, checking isolation, starting/stopping services, and cleaning up.
- Configuration: Project-specific settings for database provisioning, application startup, ports, and test commands.


### Video Evidence and Interaction Recordings

The skill should support recording actual application usage as video evidence, in addition to screenshots.

Use Playwright's built-in video recording capabilities.

Requirements:

Record browser sessions while executing meaningful user workflows.

Capture actual interactions, not artificially assembled demonstrations.

Record complete feature workflows, including navigation, user input, state changes, and resulting UI behavior.

Support desktop and mobile viewport recordings.

Use realistic seeded data.

Record important interaction states, animations, transitions, and responsive behavior.

Save recordings under docs/evidence/{feature}/videos/.

Keep videos and screenshots organized by scenario.

Generate descriptive filenames.

Include a README describing each recording and the workflow it demonstrates.

Recording Strategy

Do not record every single test indiscriminately.

Instead:

Record at least one complete happy-path workflow for significant user-facing features.

Record important alternative workflows when they demonstrate meaningful behavior.

Record error handling when it is an important part of the feature.

Avoid unnecessarily large or redundant recordings.

Video Quality

Use consistent viewport dimensions.

Ensure recordings are at a useful resolution.

Avoid capturing secrets, credentials, personal information, or sensitive environment details.

Ensure videos actually contain the intended interaction and are playable before reporting success.

Evidence Report

Include video paths alongside screenshot paths in the execution manifest and completion report.

Video evidence must remain available after the ephemeral database and application environment are shut down.