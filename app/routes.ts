import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("projects", "routes/projects.tsx"),
  route("projects/sokoban", "routes/sokoban.tsx"),
  route("projects/steam-sentiment", "routes/steam.tsx"),
] satisfies RouteConfig;
