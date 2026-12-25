import {execFileSync} from "node:child_process"
process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "864623734627-keg1tus1u3qs2sl7gh2vd5dajse75e0e.apps.googleusercontent.com"
execFileSync(process.execPath,["node_modules/next/dist/bin/next","build","--webpack"],{stdio:"inherit"})
await import("./pages-payloads.mjs")
