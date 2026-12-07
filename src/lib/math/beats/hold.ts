// How long the player waits for a line's clip before it moves on: 4 s, and 95 ms a letter of the words shown. A
// clip that ends sooner moves on as it ends; one that runs longer is cut off by the next line. The narrator reads
// calmly, and a line that counts one number after another ("Eleven. Twelve. Thirteen.") says more than its few
// shown letters, so the wait is set 1.5 s past a plain line's length.
export const lineHold = (shown: string) => 4000 + shown.length * 95;
