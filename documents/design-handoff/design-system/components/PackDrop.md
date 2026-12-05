# PackDrop

The drop zone where the host loads a question pack or theme pack (JSON / CSV).

- States: `empty`, `ready` (file name + what it contains), `error` (what is wrong and where — line and column).
- Put a secondary Button **Tải file mẫu** next to it. `accept` defaults to `.json,.csv`; the consumer parses and validates in `onFile`.
