// chunk size / world height live in their own module: world.ts <-> mesher.ts import each other,
// and reading these from world.ts inside mesher.ts crashed at start-up ("Cannot access 'CS' before initialization")
export const CS = 16;
export const CH = 80;
