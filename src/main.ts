import { Config } from "./core/Config";
import { Logger } from "./core/Logger";
import { Store } from "./core/Store";
import { Telemetry } from "./core/Telemetry";

const runtime = Config.get();
Logger.configure({ level: runtime.logLevel });
const log = Logger.scope("app");

Store.hydrate();
Telemetry.start();
log.info("loska foundation initialized", {
  version: runtime.buildVersion,
  canonical: runtime.canonicalOrigin,
});
