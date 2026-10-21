import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cenexa: {
          blue: "#246bfe",
          "blue-dark": "#1743b7",
          "blue-soft": "#eaf2ff",
          ink: "#102a43",
          muted: "#5e7189",
          border: "#dbe7f3",
          paper: "#fbfdff",
        },
      },
      maxWidth: { cenexa: "1280px" },
      boxShadow: { cenexa: "0 18px 50px rgba(16,42,67,.10)" },
    },
  },
  plugins: [],
};

export default config;
