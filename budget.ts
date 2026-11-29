//import data from "./budget.json";
import {
    showCategories,
    showTotalExpensesByCategory
} from "./src/db/Queries.ts";
//import * as d3 from "d3";



/////////////////////////////////////
//giving a budget amount to each c_id in local storage

interface Expense {
    c_id: number
    category: string;
    budget: number;
    currency: string;
    spent:number;
}

interface category {
    c_id: number;
    category: string | null;
}

let categories: category[] =[];
let expenses: Expense[] = [];


const monthInput = document.querySelector<HTMLInputElement>("#selected-month");

const budgetList = document.getElementById("expense-list");

const addPopup = document.getElementById("category-popup-container");
const categoryDropdown = document.querySelector<HTMLSelectElement>("#category-name");
const currencyDropdown = document.querySelector<HTMLSelectElement>("#category-currency");
const budgetInput = document.querySelector<HTMLInputElement>("#category-limit");


//create category dropdown
async function loadCategories()
{
    const result = await showCategories();

    categories = (result ?? []) as category[];

    if (!categoryDropdown)
        return;

    categoryDropdown.innerHTML =
        `<option value="">-- Select Category --</option>`;

    categories.forEach(category => {

        const option = document.createElement("option");

        option.value = String(category.c_id);

        option.textContent = category.category ?? "Unnamed";

        categoryDropdown.appendChild(option);
    });
}

/////////////////////////////////////////////////////

//convert month to start and end dates
function getMonthDateRange(selectedMonth: string) {

    const [year, month] = selectedMonth.split("-").map(Number);

    const startDate = `${selectedMonth}-01`;

    const lastDay = new Date(year, month, 0).getDate();

    const endDate = `${selectedMonth}-${String(lastDay).padStart(2, "0")}`;

    return {
        startDate,
        endDate
    };
}

///////////////////////////////////////////////

//save budgets with its category for each month
function getBudgetStorage() {

    return `categoryBudgets:${monthInput?.value}`;
}

function loadMonthBudgets(): Expense[] {

    const saved = localStorage.getItem(getBudgetStorage());

    if (!saved) return [];

    return JSON.parse(saved) as Expense[];
}

function saveMonthBudgets() {

    localStorage.setItem(
        getBudgetStorage(),
        JSON.stringify(expenses)
    );
}


///////////////////////////////////////////////

//retrieve the start and end dates for this page
function getDates(SelectedMonth: string) {

    const [year, month] = SelectedMonth.split("-").map(Number);

    const lastDay = new Date(
        year,
        month,
        0
    ).getDate();

    return {
        start: `${month}-01`,
        end: `${month}-${String(lastDay).padStart(2, "0")}`
    };
}
/*
//retireve for passing to queries
function getDateRange(selectedMonth: string) {

    const [year, month] = selectedMonth.split("-").map(Number);

    const startDate = `${selectedMonth}-01`;

    const lastDay = new Date(year, month, 0).getDate();

    const endDate =
        `${selectedMonth}-${String(lastDay).padStart(2, "0")}`;

    return {
        startDate,
        endDate
    };
}
*/
const monthDropdown = document.querySelector<HTMLInputElement>("#selected-month");

monthDropdown?.addEventListener("change", () => {

    if (!monthDropdown.value) return;

    const { startDate, endDate } = getMonthDateRange(monthDropdown.value);

    console.log(startDate);
    console.log(endDate);

});
///////////////////////////////////////////////

//get expenses by month
async function loadMonthlyExpenses() {

    if (!monthInput?.value) return;

    const { start, end } = getDates(monthInput.value);

    expenses = loadMonthBudgets();

    for (const expense of expenses) {

        const spent = await showTotalExpensesByCategory(
            start,
            end,
            expense.c_id
        );

        expense.spent = Number(spent ?? 0);
    }

    displayExpenses();
    //updatePieChart();
    updateTotals();
}


///////////////////////////////////////////////

//popup
const addButton = document.getElementById("add");
const cancelButton = document.getElementById("cancel");
const confirmAddButton = document.getElementById("add-new");

addButton?.addEventListener("click", () => {

    addPopup?.classList.remove("hidden");

});

cancelButton?.addEventListener("click", () => {

    addPopup?.classList.add("hidden");

});

confirmAddButton?.addEventListener("click", async () => {

    const categoryID = Number(categoryDropdown?.value);
    const amount = Number(budgetInput?.value);
    const currency = currencyDropdown?.value ?? "JPY";

    if (!categoryID || amount <= 0 || !Number.isFinite(amount)) {
        alert("Select a category and enter a budget.");
        return;
    }

    const alreadyExists = expenses.some(expense => expense.c_id === categoryID);

    if (alreadyExists) {
        alert("This category already has a budget.");
        return;
    }

    const selectedCategory = categories.find(category => category.c_id === categoryID);

    if (!selectedCategory) return;

    const newExpense: Expense = {

        c_id: categoryID,
        category: selectedCategory.category ?? "Unnamed",
        budget: amount,
        currency: currency,
        spent: 0
    };

    expenses.push(newExpense);

    saveMonthBudgets();
    await loadMonthlyExpenses();

    addPopup?.classList.add("hidden");

    if (categoryDropdown) categoryDropdown.value = "";
    if (budgetInput) budgetInput.value = "";

});

///////////////////////////////////////////////

//displaying budgets
function displayExpenses() {

    if (!budgetList) return;

    budgetList.innerHTML = "";

    expenses.forEach(expense => {

        const remaining = expense.budget - expense.spent;

        const category = document.createElement("div");

        category.classList.add("expense-category");

        const currencySymbols: Record<string, string> = {
            JPY: "¥",
            USD: "$",
        };

        const symbol = currencySymbols[expense.currency] ?? expense.currency;

        const top = document.createElement("div");
        top.classList.add("top");

        const name = document.createElement("span");
        name.textContent = expense.category;

        const amount = document.createElement("span");
        amount.classList.add("amount");
        amount.textContent = `${symbol}${expense.budget}`;

        top.append(name, amount);

        const details = document.createElement("div");
        details.classList.add("expense-details");
        details.textContent = `Spent: ${symbol}${expense.spent} | Left: ${symbol}${remaining}`;

        category.append(top, details);
        budgetList.appendChild(category);

    });
}

///////////////////////////////////////////////

//edit button
const editButton = document.getElementById("edit");

let doneEditing = false;

editButton?.addEventListener("click", () => {

    if (!doneEditing) {

        const amounts = document.querySelectorAll<HTMLElement>(".amount");

        amounts.forEach((amount, index) => {

            const input = document.createElement("input");

            input.type = "number";
            input.min = "0";
            input.value = String(expenses[index].budget);

            input.classList.add("amount");

            amount.replaceWith(input);

        });

        editButton.textContent = "Save";

        doneEditing = true;

    } else {

        const inputs = document.querySelectorAll<HTMLInputElement>(".amount");

        inputs.forEach((input, index) => {

            const newAmount = Number(input.value);

            if (Number.isFinite(newAmount) && newAmount >= 0) {
                expenses[index].budget = newAmount;
            }

        });

        saveMonthBudgets();
        displayExpenses();
        //updatePieChart();
        updateTotals();

        editButton.textContent = "Edit";

        doneEditing = false;
    }
});
/*
///////////////////////////////////////////////
//Budget Pie Chart
interface ChartData {
    category:string;
    value: number;
}

const chartElement = document.querySelector("#pie-chart-container");
const chartContainer = d3.select(chartElement);

const width = 150;
const height = 150;
const radius = (Math.min(width, height) / 2) - 10;

const svg = chartContainer
.append("svg")
.attr("viewBox", `0 0 ${width} ${height}`)
.append("g")
.attr("transform", `translate(${width / 2}, ${height / 2})`)

const color = d3.scaleOrdinal(d3.schemeTableau10);

const pie = d3.pie<ChartData>()
.value(d => d.value)
.sort(null);

const arc = d3.arc()
.innerRadius(0)
.outerRadius(radius);

function updatePieChart(){
    const chartDatas: ChartData[] = expenses.map(expense => ({
        category: expense.category,
        value: expense.budget
    }));

    const nonZeroData = chartDatas.filter(item => item.value > 0);
    const pieData = pie(nonZeroData);

    svg.selectAll("path")
        .data(pieData, d => d.data.category)
        .join("path")
        .attr("fill", d => color(d.data.category))
        .attr("stroke", "#fff")
        .attr("stroke-width", 2)
        .transition()
        .duration(400)
        .attr("d", arc);

}
*/
function updateTotals() {

    const totalBudget = expenses.reduce((sum, expense) => sum + expense.budget, 0);

    const totalSpent = expenses.reduce((sum, expense) => sum + expense.spent, 0);

    const budgetElement =   document.getElementById("total-budget");

    const spentElement = document.getElementById("total-spent");

    if (budgetElement) {
        budgetElement.textContent = ` Budget: ${totalBudget}`;
    }

    if (spentElement) {
        spentElement.textContent = ` Spent: ${totalSpent}`;
    }
}

////////////////////////////////////////////////////////////

//change month tile based on selected month
const monthTitle = document.getElementById("budget-month-title");

async function displayMonthTitle()
{
    if (!monthInput?.value) return;

    const [year, month] = monthInput.value.split("-");

    const date = new Date(
        Number(year),
        Number(month) - 1
    );

    if (monthTitle) {
        monthTitle.textContent =
            date.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric"
            });
    }

    await loadMonthlyExpenses();
}

monthInput?.addEventListener("change", displayMonthTitle);


///////////////////////////////////////////////

//initialize page
async function init() {
    if(!monthInput) return;

    monthInput.value = new Date()
        .toString()
        .slice(0, 7);

    await loadCategories();
    await displayMonthTitle();
}

init();