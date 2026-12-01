using { hr as db } from '../db/schema';

@path: 'dashboard'
service DashboardService {

    @readonly
    entity Employees as projection on db.Employees;

    @readonly
    entity LeaveTypes as projection on db.LeaveTypes;

    @readonly
    entity LeaveRequests as projection on db.LeaveRequests;

    @readonly
    entity LeaveBalances as projection on db.LeaveBalances;

    type DashboardStats {
        employeeCode     : String;
        employeeName     : String;
        availableBalance : Integer;
        pendingRequests  : Integer;
        approvedRequests : Integer;
        rejectedRequests : Integer;
        pendingApprovals : Integer;
    }

    function getDashboard(
        employeeCode : String
    ) returns DashboardStats;

    function getMyRequests(
        employeeCode : String
    ) returns many LeaveRequests;

    function getPendingApprovals(
        employeeCode : String
    ) returns many LeaveRequests;
}