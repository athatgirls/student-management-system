package org.example.service;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Value;
import org.example.model.StudentModel;
import org.example.repository.StudentRepository;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import static org.example.service.DailyTaskAudienceService.SUPPORTED_IDENTITIES;

@Service
public class StudentPoliticalStatusBatchService {
    public static final int MAX_ROWS = 10_000;

    private final StudentRepository studentRepository;
    private final MongoTemplate mongoTemplate;

    public StudentPoliticalStatusBatchService(StudentRepository studentRepository, MongoTemplate mongoTemplate) {
        this.studentRepository = studentRepository;
        this.mongoTemplate = mongoTemplate;
    }

    public Map<String, Object> process(List<?> input, boolean preview) {
        List<ImportRow> importRows = new ArrayList<>(input.size());
        Map<String, Integer> studentIdCounts = new HashMap<>();
        for (Object value : input) {
            ImportRow row = parse(value, importRows.size() + 2);
            importRows.add(row);
            if (!row.getStudentId().isEmpty()) {
                studentIdCounts.merge(row.getStudentId(), 1, Integer::sum);
            }
        }

        List<String> lookupIds = importRows.stream()
                .filter(row -> studentIdCounts.getOrDefault(row.getStudentId(), 0) == 1)
                .filter(row -> !row.getName().isEmpty() && SUPPORTED_IDENTITIES.contains(row.getPoliticalStatus()))
                .map(ImportRow::getStudentId)
                .collect(Collectors.toList());
        Map<String, List<StudentModel>> students = lookupIds.isEmpty() ? Map.of()
                : studentRepository.findByStudentIdIn(lookupIds).stream()
                        .collect(Collectors.groupingBy(StudentModel::getStudentId));

        List<RowResult> rows = new ArrayList<>(importRows.size());
        Map<String, Integer> totals = new HashMap<>();
        for (ImportRow row : importRows) {
            RowResult result = processRow(row, studentIdCounts, students, preview);
            rows.add(result);
            totals.merge(result.getStatus(), 1, Integer::sum);
        }

        return Map.of("total", rows.size(), "ready", totals.getOrDefault("ready", 0),
                "unchanged", totals.getOrDefault("unchanged", 0), "invalid", totals.getOrDefault("invalid", 0),
                "updated", totals.getOrDefault("updated", 0), "rows", rows);
    }

    private RowResult processRow(ImportRow row, Map<String, Integer> studentIdCounts,
                                 Map<String, List<StudentModel>> students, boolean preview) {
        if (row.getStudentId().isEmpty()) {
            return row.result(null, "invalid", "请填写学号");
        }
        if (studentIdCounts.get(row.getStudentId()) > 1) {
            return row.result(null, "invalid", "同一学号出现多次");
        }
        if (row.getName().isEmpty()) {
            return row.result(null, "invalid", "请填写姓名");
        }
        if (!SUPPORTED_IDENTITIES.contains(row.getPoliticalStatus())) {
            return row.result(null, "invalid", "政治面貌填写有误，请使用系统选项");
        }

        List<StudentModel> matches = students.getOrDefault(row.getStudentId(), List.of());
        if (matches.isEmpty()) {
            return row.result(null, "invalid", "系统中找不到该学号");
        }
        if (matches.size() > 1) {
            return row.result(null, "invalid", "系统中有多个学生使用该学号");
        }
        StudentModel student = matches.get(0);
        if (!row.getName().equals(trimmedText(student.getName()))) {
            return row.result(null, "invalid", "学号与姓名不匹配");
        }

        String currentStatus = student.getPoliticalStatus();
        if (!preview && (!row.isExpectedStatusProvided()
                || !Objects.equals(currentStatus, row.getExpectedCurrentStatus()))) {
            return row.result(currentStatus, "invalid", "政治面貌已变动或缺少核对信息，请重新预览");
        }
        if (row.getPoliticalStatus().equals(currentStatus)) {
            return row.result(currentStatus, "unchanged", "政治面貌已相同");
        }
        if (preview) {
            return row.result(currentStatus, "ready", "可以更新");
        }

        Query query = Query.query(Criteria.where("_id").is(student.getId())
                .and("studentId").is(student.getStudentId())
                .and("name").is(student.getName())
                .and("politicalStatus").is(currentStatus));
        Update update = new Update().set("politicalStatus", row.getPoliticalStatus());
        if (mongoTemplate.updateFirst(query, update, StudentModel.class).getModifiedCount() == 1) {
            return row.result(currentStatus, "updated", "已更新");
        }
        return row.result(currentStatus, "invalid", "学生信息已变动，请重新预览");
    }

    private static ImportRow parse(Object value, int fallbackRowNumber) {
        Map<?, ?> row = value instanceof Map ? (Map<?, ?>) value : Map.of();
        Object rowNumber = row.get("rowNumber");
        int number = rowNumber instanceof Integer && (Integer) rowNumber > 0
                ? (Integer) rowNumber : fallbackRowNumber;
        Object expectedStatus = row.get("expectedCurrentStatus");
        boolean expectedStatusProvided = row.containsKey("expectedCurrentStatus")
                && (expectedStatus == null || expectedStatus instanceof String);
        return new ImportRow(number, trimmedText(row.get("studentId")), trimmedText(row.get("name")),
                trimmedText(row.get("politicalStatus")), expectedStatusProvided,
                expectedStatus instanceof String ? (String) expectedStatus : null);
    }

    private static String trimmedText(Object value) {
        return value instanceof String ? ((String) value).strip() : "";
    }

    @Value
    private static class ImportRow {
        int rowNumber;
        String studentId;
        String name;
        String politicalStatus;
        boolean expectedStatusProvided;
        String expectedCurrentStatus;

        RowResult result(String currentStatus, String status, String message) {
            return new RowResult(rowNumber, studentId, name, politicalStatus, currentStatus, status, message);
        }
    }

    @Value
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public static class RowResult {
        int rowNumber;
        String studentId;
        String name;
        String politicalStatus;
        String currentPoliticalStatus;
        String status;
        String message;
    }
}
