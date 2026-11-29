/*
import {
    showCategories,
    showPieSlicePercentage
} from "./src/db/Queries.ts";
import * as d3 from "d3";

interface ChartData {
    category:string;
    value: number;
}

interface Category {
    c_id: number;
    category: string|null;
}


export async function updatePieChart(
    containerID: string,
    startDate: string,
    endDate: string
){

    const categories = await showCategories() as Category[];
    const chartDatas: ChartData[] = [];

    for(const category of categories) {
        if(!category.category) continue;

        const percentage = await showPieSlicePercentage(startDate, endDate, category.c_id);
        chartDatas.push({category: category.category, value: Number(percentage ?? 0)})
    }

    const chartElement = document.querySelector(containerID);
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

    const arc = d3.arc<d3.PieArcDatum<ChartData>>()
    .innerRadius(0)
    .outerRadius(radius);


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