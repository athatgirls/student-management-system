package org.example;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mongodb.client.result.UpdateResult;
import org.bson.Document;
import org.example.controller.StudentController;
import org.example.model.StudentModel;
import org.example.repository.StudentRepository;
import org.example.service.CurrentUserAccessService;
import org.example.service.StudentPoliticalStatusBatchService;
import org.example.service.StudentPoliticalStatusBatchService.RowResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class StudentPoliticalStatusBatchTest {
    private final StudentRepository students = mock(StudentRepository.class);
    private final MongoTemplate mongo = mock(MongoTemplate.class);
    private final StudentPoliticalStatusBatchService service = new StudentPoliticalStatusBatchService(students, mongo);
    private final StudentController controller = new StudentController();
    private final Map<String, Object> admin = Map.of("userType", "admin");

    @BeforeEach
    void setControllerDependencies() {
        ReflectionTestUtils.setField(controller, "studentPoliticalStatusBatchService", service);
        ReflectionTestUtils.setField(controller, "currentUserAccessService", new CurrentUserAccessService(students));
    }

    @Test
    void previewValidatesRowsAndKeepsTheirOrderWithoutWriting() throws Exception {
        when(students.findByStudentIdIn(any())).thenReturn(List.of(
                student("first", "0001", "张三", null),
                student("second", "0002", "李四", "群众"),
                student("third", "0003", "王五", "留档状态"),
                student("duplicate1", "0006", "陈七", "群众"),
                student("duplicate2", "0006", "陈七", "群众")));
        List<Map<String, Object>> input = List.of(
                row(2, " 0001 ", " 张三 ", " 中共党员 "),
                row(4, "0002", "李四", "群众"),
                row(6, "0003", "错误的姓名", "群众"),
                row(7, "0004", "赵六", "入党申请人"),
                row(8, "0005", "孙八", "共青团员"),
                row(9, " 0005 ", "", "共青团员"),
                row(10, "0006", "陈七", "发展对象"),
                row(11, "0007", "刘九", "入党积极分子"),
                row(12, "", "", ""));
        Map<String, Object> result = service.process(input, true);
        List<RowResult> rows = rowsOf(result);

        assertEquals(9, result.get("total"));
        assertEquals(1, result.get("ready"));
        assertEquals(1, result.get("unchanged"));
        assertEquals(7, result.get("invalid"));
        assertEquals(0, result.get("updated"));
        assertEquals("ready", rows.get(0).getStatus());
        assertEquals("0001", rows.get(0).getStudentId());
        assertEquals("中共党员", rows.get(0).getPoliticalStatus());
        assertNull(rows.get(0).getCurrentPoliticalStatus());
        assertTrue(new ObjectMapper().valueToTree(rows.get(0)).get("currentPoliticalStatus").isNull());
        assertEquals(4, rows.get(1).getRowNumber());
        assertEquals("群众", rows.get(1).getCurrentPoliticalStatus());
        assertEquals("学号与姓名不匹配", rows.get(2).getMessage());
        assertEquals("同一学号出现多次", rows.get(4).getMessage());
        assertEquals("同一学号出现多次", rows.get(5).getMessage());
        assertEquals("系统中有多个学生使用该学号", rows.get(6).getMessage());
        assertEquals("系统中找不到该学号", rows.get(7).getMessage());
        verifyNoInteractions(mongo);
    }

    @Test
    void applyMatchesExactCurrentValueAndUpdatesOnlyPoliticalStatus() {
        when(students.findByStudentIdIn(any())).thenReturn(List.of(
                student("first", "0001", "张三 ", null),
                student("second", "0002", "李四", "")));
        when(mongo.updateFirst(any(Query.class), any(Update.class), eq(StudentModel.class)))
                .thenReturn(UpdateResult.acknowledged(1, 1L, null), UpdateResult.acknowledged(0, 0L, null));
        Map<String, Object> result = service.process(List.of(
                withExpected(row(2, "0001", "张三", "中共党员"), null),
                withExpected(row(3, "0002", "李四", "中共预备党员"), "")), false);

        assertEquals(1, result.get("updated"));
        assertEquals(1, result.get("invalid"));
        assertEquals("updated", rowsOf(result).get(0).getStatus());
        assertEquals("invalid", rowsOf(result).get(1).getStatus());
        assertEquals("", rowsOf(result).get(1).getCurrentPoliticalStatus());
        ArgumentCaptor<Query> queries = ArgumentCaptor.forClass(Query.class);
        ArgumentCaptor<Update> updates = ArgumentCaptor.forClass(Update.class);
        verify(mongo, org.mockito.Mockito.times(2)).updateFirst(queries.capture(), updates.capture(), eq(StudentModel.class));
        assertEquals(new Document("_id", "first").append("studentId", "0001")
                        .append("name", "张三 ").append("politicalStatus", null),
                queries.getAllValues().get(0).getQueryObject());
        assertEquals("", queries.getAllValues().get(1).getQueryObject().get("politicalStatus"));
        assertEquals(new Document("$set", new Document("politicalStatus", "中共党员")),
                updates.getAllValues().get(0).getUpdateObject());
    }

    @Test
    void applyRejectsMissingOrStaleExpectedValues() {
        when(students.findByStudentIdIn(any())).thenReturn(List.of(
                student("first", "0001", "张三", null),
                student("second", "0002", "李四", "群众"),
                student("third", "0003", "王五", "群众")));
        Map<String, Object> result = service.process(List.of(
                row(2, "0001", "张三", "群众"),
                withExpected(row(3, "0002", "李四", "群众"), ""),
                withExpected(row(4, "0003", "王五", "群众"), "群众")), false);
        assertEquals(2, result.get("invalid"));
        assertEquals(1, result.get("unchanged"));
        assertEquals(0, result.get("updated"));
        verifyNoInteractions(mongo);
    }

    @Test
    void endpointDefaultsToPreviewAndRejectsInvalidOptionsAndOversizedLists() {
        when(students.findByStudentIdIn(any())).thenReturn(List.of(student("first", "0001", "张三", null)));
        List<Map<String, Object>> input = List.of(row(2, "0001", "张三", "中共党员"));
        Map<String, Object> response = controller.batchUpdatePoliticalStatus(Map.of("rows", input), admin).getBody();
        assertEquals(200, response.get("code"));
        assertEquals(1, ((Map<?, ?>) response.get("data")).get("ready"));
        assertEquals(400, controller.batchUpdatePoliticalStatus(Map.of("rows", input, "preview", "false"), admin)
                .getBody().get("code"));
        assertEquals(400, controller.batchUpdatePoliticalStatus(
                Map.of("rows", Collections.nCopies(StudentPoliticalStatusBatchService.MAX_ROWS + 1, Map.of())), admin)
                .getBody().get("code"));
        assertThrows(AccessDeniedException.class, () -> controller.batchUpdatePoliticalStatus(
                Map.of("rows", input), Map.of("userType", "student")));
        verifyNoInteractions(mongo);
    }

    private static Map<String, Object> row(int rowNumber, String studentId, String name, String status) {
        return Map.of("rowNumber", rowNumber, "studentId", studentId, "name", name, "politicalStatus", status);
    }

    private static Map<String, Object> withExpected(Map<String, Object> row, String expected) {
        Map<String, Object> result = new HashMap<>(row);
        result.put("expectedCurrentStatus", expected);
        return result;
    }

    private static StudentModel student(String id, String studentId, String name, String politicalStatus) {
        StudentModel student = new StudentModel();
        student.setId(id);
        student.setStudentId(studentId);
        student.setName(name);
        student.setPoliticalStatus(politicalStatus);
        return student;
    }

    @SuppressWarnings("unchecked")
    private static List<RowResult> rowsOf(Map<String, Object> result) {
        return (List<RowResult>) result.get("rows");
    }
}
