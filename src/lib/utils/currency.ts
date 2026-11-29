/**
 * Currency and Number to Words utility for Cenexa Systems billing
 */

export function formatIndianRupees(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(amount)
    .replace("₹", "₹");
}

const ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

function convertLessThanOneThousand(num: number): string {
  let str = "";
  if (num >= 100) {
    str += ONES[Math.floor(num / 100)] + " hundred ";
    num %= 100;
  }
  if (num >= 20) {
    str += TENS[Math.floor(num / 10)] + " ";
    num %= 10;
  }
  if (num > 0) {
    str += ONES[num] + " ";
  }
  return str.trim();
}

/**
 * Converts Indian Rupee integer amounts to English words (e.g. 40000 -> "Forty thousand rupees only")
 */
export function numberToIndianRupeesWords(amount: number): string {
  if (amount === 0) return "Zero rupees only";
  if (amount < 0) return "Minus " + numberToIndianRupeesWords(Math.abs(amount));

  const integerPart = Math.floor(amount);
  const paisePart = Math.round((amount - integerPart) * 100);

  let num = integerPart;
  let words = "";

  // Crores (1,00,00,000)
  if (num >= 10000000) {
    const crores = Math.floor(num / 10000000);
    words += convertLessThanOneThousand(crores) + " crore ";
    num %= 10000000;
  }

  // Lakhs (1,00,000)
  if (num >= 100000) {
    const lakhs = Math.floor(num / 100000);
    words += convertLessThanOneThousand(lakhs) + " lakh ";
    num %= 100000;
  }

  // Thousands (1,000)
  if (num >= 1000) {
    const thousands = Math.floor(num / 1000);
    words += convertLessThanOneThousand(thousands) + " thousand ";
    num %= 1000;
  }

  // Remaining (< 1000)
  if (num > 0) {
    words += convertLessThanOneThousand(num) + " ";
  }

  words = words.trim();
  // Capitalize first letter
  if (words.length > 0) {
    words = words.charAt(0).toUpperCase() + words.slice(1);
  }

  let result = `${words} rupees`;
  if (paisePart > 0) {
    result += ` and ${convertLessThanOneThousand(paisePart)} paise`;
  }
  result += " only";

  return result;
}
