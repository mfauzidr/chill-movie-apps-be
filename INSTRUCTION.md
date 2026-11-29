# Implementation Conventions

- Follow the existing router → handler → service → repository flow when it fits. Keep HTTP serialization in handlers, requirement-backed validation and business rules in services, and SQL in repositories.
- Use the router, handler, service, repository, and model module layout where it fits. Do not add boilerplate layers to small changes.
- Use `AppError` for expected client errors and preserve the response envelopes and API contracts described by current handlers.
- Validate required input and database column limits. Add other validation only when the mission or an existing business rule requires it.
- Parameterize SQL values and allowlist dynamic table and column names.
- Do not return user passwords.
- Check the schema, mounted routes, and closest existing module before changing those areas.

See [AGENTS.md](AGENTS.md) for scope and safety rules, and [CONTEXT.md](CONTEXT.md) for current project facts.
