import { cookies } from "next/headers";

import type { Locale } from "@/lib/site";

import { LOCALE_COOKIE, localeFrom } from "./index";

/** The request's locale, from the language cookie (default es-CL). Makes the route dynamic. */
export async function getLocale(): Promise<Locale> {
  return localeFrom((await cookies()).get(LOCALE_COOKIE)?.value);
}
