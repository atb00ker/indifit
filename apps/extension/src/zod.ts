import { z } from "zod";

// An extension may not build code from text, which zod would try first.
z.config({ jitless: true });
