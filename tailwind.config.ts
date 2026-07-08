import type { Config } from "tailwindcss";
import forms from "@tailwindcss/forms";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111827",
        paper: "#f7f5ef",
        field: "#f1f5f9",
        scout: {
          green: "#137a49",
          yellow: "#b7791f",
          red: "#b42318",
          blue: "#1d4ed8"
        }
      },
      boxShadow: {
        soft: "0 18px 50px rgba(17, 24, 39, 0.10)"
      }
    }
  },
  plugins: [forms]
};

export default config;
