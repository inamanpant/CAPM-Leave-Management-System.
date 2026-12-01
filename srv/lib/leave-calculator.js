function calculateLeaveDays(startDate, endDate) {

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (
        !startDate ||
        !endDate ||
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
    ) {
        throw Object.assign(
            new Error("Invalid leave dates."),
            { statusCode: 400 }
        );
    }

    if (end < start) {
        throw Object.assign(
            new Error("End date cannot be before start date."),
            { statusCode: 400 }
        );
    }

    const millisecondsPerDay = 1000 * 60 * 60 * 24;

    return Math.floor(
        (end - start) / millisecondsPerDay
    ) + 1;
}

export {
    calculateLeaveDays
};